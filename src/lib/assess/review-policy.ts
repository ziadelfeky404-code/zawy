import { hasTenantPermission, type AuthorizationSubject } from '@/lib/auth/authorization';

/**
 * AC-API-07: automated scoring may only produce a provisional score. The final
 * grade is a human decision, so the attempt owner can never be their own reviewer.
 */
export function canSetFinalScore(
  subject: AuthorizationSubject,
  tenantId: string,
  attemptStudentId: string,
): boolean {
  return (
    Boolean(subject.userId) &&
    subject.userId !== attemptStudentId &&
    hasTenantPermission(subject, tenantId, 'assessment:review')
  );
}
