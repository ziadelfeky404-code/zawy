import 'server-only';

import { ApiError } from '@/lib/api/errors';
import {
  appendAuditEvent,
  requireTenantPermission,
  type AuthContext,
} from '@/lib/auth/context';
import { getAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import type { Json, Tables } from '@/types/database';
import type { MaterialUploadInput } from './validation';

export type ContentAssetRow = Tables<'content_assets'>;

const BUCKET = 'learn-materials';
const DOWNLOAD_TTL_SECONDS = 60 * 60;

async function userClient() {
  const client = await createClient();
  if (!client) throw new ApiError(503, 'auth_unavailable', 'error.generic');
  return client;
}

function fail(messageKey: 'learn.error.loadFailed' | 'learn.material.uploadUrlFailed' | 'learn.material.downloadUrlFailed', error: { message: string }): never {
  throw new ApiError(500, 'database_error', messageKey, { detail: error.message });
}

function safeFileName(fileName: string): string {
  return fileName.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'file';
}

export async function createMaterialUpload(
  context: AuthContext,
  input: MaterialUploadInput,
): Promise<{
  assetId: string;
  path: string;
  token: string;
  signedUrl: string;
}> {
  requireTenantPermission(context, input.tenantId, 'content:write');

  const client = await userClient();
  if (input.lessonId) {
    const { data: lesson, error: lessonError } = await client
      .from('lessons')
      .select('id')
      .eq('id', input.lessonId)
      .eq('tenant_id', input.tenantId)
      .maybeSingle();
    if (lessonError) fail('learn.error.loadFailed', lessonError);
    if (!lesson) throw new ApiError(404, 'not_found', 'learn.error.notFound');
  }

  const pathId = crypto.randomUUID();
  const objectPath = `${input.tenantId}/${input.lessonId ?? 'general'}/${pathId}-${safeFileName(input.fileName)}`;
  const upload = await getAdminClient()
    .storage.from(BUCKET)
    .createSignedUploadUrl(objectPath);
  if (upload.error || !upload.data) {
    fail('learn.material.uploadUrlFailed', upload.error ?? new Error('no upload url'));
  }

  const metadata: Json = {
    ...input.accessibilityMetadata,
    ...(input.altText ? { altText: input.altText } : {}),
    ...(input.caption ? { caption: input.caption } : {}),
    ...(input.captionsRef ? { captionsRef: input.captionsRef } : {}),
    ...(input.transcriptRef ? { transcriptRef: input.transcriptRef } : {}),
  };

  const { data: assetId, error: assetError } = await client.rpc(
    'create_content_asset_record',
    {
      p_tenant: input.tenantId,
      p_lesson: input.lessonId ?? null,
      p_file_name: input.fileName,
      p_storage_path: objectPath,
      p_mime_type: input.mimeType,
      p_file_size: input.fileSize,
      p_alt_text: input.altText ?? null,
      p_caption: input.caption ?? null,
      p_captions_ref: input.captionsRef ?? null,
      p_transcript_ref: input.transcriptRef ?? null,
      p_metadata: metadata,
      p_uploaded_by: context.userId,
    },
  );
  if (assetError || !assetId) {
    fail('learn.material.uploadUrlFailed', assetError ?? new Error('no asset id'));
  }

  await appendAuditEvent({
    tenantId: input.tenantId,
    actorUserId: context.userId,
    action: 'content.upload_url.created',
    resourceType: 'content_asset',
    resourceId: assetId,
    metadata: { path: objectPath, mimeType: input.mimeType, fileSize: input.fileSize },
  });

  return {
    assetId,
    path: objectPath,
    token: upload.data.token,
    signedUrl: upload.data.signedUrl,
  };
}

export async function listContentAssets(
  context: AuthContext,
  tenantId: string,
  lessonId?: string,
): Promise<ContentAssetRow[]> {
  requireTenantPermission(context, tenantId, 'content:read');

  let query = (await userClient())
    .from('content_assets')
    .select('*')
    .eq('tenant_id', tenantId)
    .order('created_at', { ascending: false });
  if (lessonId) query = query.eq('lesson_id', lessonId);

  const { data, error } = await query;
  if (error) fail('learn.error.loadFailed', error);
  return data ?? [];
}

export async function getMaterialDownloadUrl(
  context: AuthContext,
  assetId: string,
): Promise<{ url: string; expiresIn: number; asset: ContentAssetRow }> {
  const { data: asset, error } = await (await userClient())
    .from('content_assets')
    .select('*')
    .eq('id', assetId)
    .maybeSingle();
  if (error) fail('learn.error.loadFailed', error);
  if (!asset) throw new ApiError(404, 'not_found', 'learn.error.notFound');

  requireTenantPermission(context, asset.tenant_id, 'content:read');
  if (asset.scan_status === 'flagged' || asset.scan_status === 'failed') {
    throw new ApiError(403, 'forbidden', 'learn.error.forbidden');
  }

  const signed = await getAdminClient()
    .storage.from(BUCKET)
    .createSignedUrl(asset.storage_path, DOWNLOAD_TTL_SECONDS);
  if (signed.error || !signed.data) {
    fail('learn.material.downloadUrlFailed', signed.error ?? new Error('no download url'));
  }

  await appendAuditEvent({
    tenantId: asset.tenant_id,
    actorUserId: context.userId,
    action: 'content.download_url.created',
    resourceType: 'content_asset',
    resourceId: asset.id,
  });

  return { url: signed.data.signedUrl, expiresIn: DOWNLOAD_TTL_SECONDS, asset };
}

export async function recordScanResult(
  assetId: string,
  status: 'clean' | 'flagged' | 'failed',
  error?: string,
): Promise<void> {
  const admin = getAdminClient();
  const { error: updateError } = await admin
    .from('content_assets')
    .update({ scan_status: status })
    .eq('id', assetId);
  if (updateError) throw new Error(updateError.message);

  const { error: queueError } = await admin
    .from('content_scan_queue')
    .update({
      status,
      completed_at: new Date().toISOString(),
      last_error: error ?? null,
    })
    .eq('asset_id', assetId)
    .eq('status', 'queued');
  if (queueError) throw new Error(queueError.message);
}
