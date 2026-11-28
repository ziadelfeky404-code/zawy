import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const migrationsDir = join(process.cwd(), 'supabase', 'migrations');
const files = readdirSync(migrationsDir)
  .filter((file) => file.endsWith('.sql'))
  .sort();

if (files.length === 0) {
  console.error('No SQL migrations found.');
  process.exit(1);
}

const versionPattern = /^(\d{14})_[\w-]+\.sql$/;
const seen = new Set();
let previous = '';
const errors = [];

for (const file of files) {
  const match = file.match(versionPattern);
  if (!match) {
    errors.push(`${file}: filename must be YYYYMMDDHHMMSS_name.sql`);
    continue;
  }

  const version = match[1];
  if (seen.has(version)) errors.push(`${file}: duplicate migration version ${version}`);
  seen.add(version);
  if (previous && version <= previous) {
    errors.push(`${file}: version must be greater than ${previous}`);
  }
  previous = version;

  const sql = readFileSync(join(migrationsDir, file), 'utf8');
  if (!/\bBEGIN\s*;/i.test(sql)) errors.push(`${file}: missing BEGIN;`);
  if (!/\bCOMMIT\s*;/i.test(sql)) errors.push(`${file}: missing COMMIT;`);
  if (!/rollback/i.test(sql)) errors.push(`${file}: missing rollback note`);
}

if (errors.length > 0) {
  for (const error of errors) console.error(`ERROR ${error}`);
  process.exit(1);
}

console.log(`Migration check passed: ${files.length} versioned migrations.`);
for (const file of files) console.log(`  - ${file}`);
