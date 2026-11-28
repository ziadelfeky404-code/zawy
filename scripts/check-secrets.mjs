#!/usr/bin/env node
/**
 * ZAWY-005 — Secret scanning gate.
 *
 * Scans tracked and untracked-but-not-ignored files for credential-shaped
 * strings. Intentionally reports only file:line and a redacted preview.
 * This gate complements, never replaces, credential rotation (ZAWY-001).
 */

import { execFileSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(process.cwd());
const SECRET_NAME =
  'VERCEL_OIDC_TOKEN|SUPABASE_SERVICE_ROLE_KEY|GOOGLE_GENAI_API_KEY|PAYMENT_PROVIDER_SECRET';

const rules = [
  {
    id: 'JWT',
    description: 'JWT-like token',
    pattern: /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g,
  },
  {
    id: 'PRIVATE_KEY',
    description: 'PEM private key',
    pattern: /-----BEGIN (?:RSA |EC |OPENSSH |DSA |ENCRYPTED )?PRIVATE KEY-----/g,
  },
  {
    id: 'ASSIGNED_SECRET',
    description: 'Assigned secret value',
    pattern: new RegExp(
      `\\b(?:${SECRET_NAME})\\s*=\\s*(?!your-|<|\\$\\{|['"]{2})([^\\s#;'"]{8,})`,
      'g',
    ),
  },
  {
    id: 'AWS_ACCESS_KEY',
    description: 'AWS access key id',
    pattern: /\bAKIA[0-9A-Z]{16}\b/g,
  },
];

const skipFiles = new Set([
  'scripts/check-secrets.mjs',
  '.env.local.example',
  'package-lock.json',
  'docs/blueprint.md',
]);

const skipExtensions = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.ico', '.webp', '.pdf', '.zip', '.rar', '.woff', '.woff2',
]);

function listFiles() {
  try {
    const output = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
      cwd: root,
      encoding: 'utf8',
    });
    return output.split('\n').map((line) => line.trim()).filter(Boolean);
  } catch {
    return [];
  }
}

function redact(value) {
  const clean = value.replace(/\s+/g, '');
  if (clean.length <= 12) return '***';
  return `${clean.slice(0, 6)}…${clean.slice(-4)} (${clean.length} chars)`;
}

const findings = [];

for (const file of listFiles()) {
  if (skipFiles.has(file) || skipExtensions.has(file.slice(file.lastIndexOf('.')))) continue;

  let content;
  try {
    const fullPath = resolve(root, file);
    if (!statSync(fullPath).isFile()) continue;
    content = readFileSync(fullPath, 'utf8');
  } catch {
    continue;
  }

  for (const rule of rules) {
    rule.pattern.lastIndex = 0;
    let match;
    while ((match = rule.pattern.exec(content)) !== null) {
      const line = content.slice(0, match.index).split('\n').length;
      const raw = match[1] ?? match[0];
      findings.push({ file, line, rule: rule.id, description: rule.description, preview: redact(raw) });
      if (match[0].length === 0) rule.pattern.lastIndex += 1;
    }
  }
}

if (findings.length > 0) {
  console.error('Secret scan FAILED:');
  for (const finding of findings) {
    console.error(
      `  ${finding.file}:${finding.line} [${finding.rule}] ${finding.description}: ${finding.preview}`,
    );
  }
  process.exit(1);
}

console.log(`Secret scan passed (${listFiles().length} files checked).`);
