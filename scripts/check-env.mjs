#!/usr/bin/env node
/**
 * ZAWY-003 — Environment verification without disclosing values.
 * Run locally with a populated .env.local, or in CI with Vercel env injected.
 */

const required = [
  { name: 'NEXT_PUBLIC_SUPABASE_URL', match: /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i },
  { name: 'NEXT_PUBLIC_SUPABASE_ANON_KEY', match: /^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/ },
];

const serverOnly = [
  { name: 'SUPABASE_SERVICE_ROLE_KEY', match: /^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/ },
];

const optional = [
  'SUPABASE_DB_URL',
  'NEXT_PUBLIC_SITE_URL',
  'NOTIFICATION_MAIL_WEBHOOK_URL',
  'OBSERVABILITY_WEBHOOK_URL',
];

const forbidden = ['VERCEL_OIDC_TOKEN'];

const missing = [];
const invalid = [];
const forbiddenFound = [];

for (const rule of [...required, ...serverOnly]) {
  const value = process.env[rule.name];
  if (!value) {
    missing.push(rule.name);
    continue;
  }
  if (!rule.match.test(value)) invalid.push(rule.name);
}

for (const name of forbidden) {
  if (process.env[name]) forbiddenFound.push(name);
}

console.log('Environment check');
console.log(`  required present : ${required.length - missing.filter((n) => required.some((r) => r.name === n)).length}/${required.length}`);
console.log(`  server-only present: ${serverOnly.filter((r) => process.env[r.name]).length}/${serverOnly.length}`);
console.log(`  optional present : ${optional.filter((n) => process.env[n]).length}/${optional.length}`);

if (missing.length) console.error(`  MISSING: ${missing.join(', ')}`);
if (invalid.length) console.error(`  INVALID FORMAT: ${invalid.join(', ')}`);
if (forbiddenFound.length) console.error(`  FORBIDDEN (rotate/remove): ${forbiddenFound.join(', ')}`);

if (missing.length || invalid.length || forbiddenFound.length) process.exit(1);
console.log('Environment check passed.');
