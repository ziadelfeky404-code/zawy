import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = process.cwd();
const errors = [];
const physicalUtility =
  /(?:^|[\s'"`])(?:-?)(?:ml|mr|pl|pr|left|right|text-left|text-right|rounded-l|rounded-r|border-l|border-r|space-x)-/;

function walk(directory) {
  const files = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.name === 'ui' && entry.isDirectory()) continue;
    const absolute = join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...walk(absolute));
    } else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) {
      files.push(absolute);
    }
  }
  return files;
}

for (const file of [...walk(join(root, 'src/app')), ...walk(join(root, 'src/components'))]) {
  const lines = readFileSync(file, 'utf8').split(/\r?\n/);
  for (const [index, line] of lines.entries()) {
    if (physicalUtility.test(line)) {
      const path = relative(root, file).split('\\').join('/');
      errors.push(`${path}:${index + 1}: physical direction utility; use logical ms/me/start/end`);
    }
  }
}

if (errors.length > 0) {
  for (const error of errors) console.error(`ERROR ${error}`);
  process.exit(1);
}

console.log('RTL check passed: no physical direction utilities outside shadcn primitives.');
