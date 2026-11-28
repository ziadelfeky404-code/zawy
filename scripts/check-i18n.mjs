import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import ts from 'typescript';

const root = process.cwd();
const dictionaryPath = join(root, 'src/i18n/dictionaries.ts');
const dictionarySource = readFileSync(dictionaryPath, 'utf8');
const errors = [];

function dictionaryBlock(startMarker, endMarker, endOffset = 0) {
  const start = dictionarySource.indexOf(startMarker, endOffset);
  if (start === -1) return '';
  const end = dictionarySource.indexOf(endMarker, start);
  if (end === -1) return '';
  return dictionarySource.slice(start, end);
}

function entriesFrom(block, locale) {
  const entries = new Map();
  const pattern = /^\s{2}'([^']+)':\s*'((?:\\.|[^'\\])*)'/gm;
  for (const match of block.matchAll(pattern)) {
    const [, key, value] = match;
    if (entries.has(key)) {
      errors.push(`${locale} dictionary has duplicate key "${key}"`);
    }
    entries.set(key, value);
  }
  return entries;
}

function placeholders(value) {
  return [...value.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
}

const arBlock = dictionaryBlock('export const ar', '} as const;');
const enBlock = dictionaryBlock('export const en', '\n};');
const arEntries = entriesFrom(arBlock, 'ar');
const enEntries = entriesFrom(enBlock, 'en');

if (arEntries.size === 0 || enEntries.size === 0) {
  errors.push('Could not parse both dictionaries; check dictionary export syntax.');
} else {
  for (const key of arEntries.keys()) {
    if (!enEntries.has(key)) errors.push(`Missing English translation for "${key}"`);
  }
  for (const key of enEntries.keys()) {
    if (!arEntries.has(key)) errors.push(`Missing Arabic translation for "${key}"`);
  }
  for (const [key, value] of arEntries) {
    const english = enEntries.get(key);
    if (!english) continue;
    const arPlaceholders = placeholders(value).join(',');
    const enPlaceholders = placeholders(english).join(',');
    if (arPlaceholders !== enPlaceholders) {
      errors.push(
        `Placeholder mismatch for "${key}": ar={${arPlaceholders}} en={${enPlaceholders}}`,
      );
    }
  }
}

const ignoredPrefixes = [
  'src/i18n/dictionaries.ts',
  'src/i18n/default-content.ts',
  'src/types/',
];

const allowedBrandTokens = new Set([
  'ZAWY',
  'Zawi',
  'Zowi',
  'Read',
  'Write',
  'Assess',
  'Braille',
  'Supabase',
  'AI',
]);

const uiAttributeNames = new Set([
  'aria-description',
  'aria-label',
  'alt',
  'placeholder',
  'title',
]);

function walk(directory) {
  const files = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const absolute = join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...walk(absolute));
    } else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name) && !entry.name.endsWith('.test.ts')) {
      files.push(absolute);
    }
  }
  return files;
}

function looksLikeUiCopy(value) {
  const trimmed = value.trim();
  if (!/[A-Za-z]{2,}/.test(trimmed)) return false;
  const words = trimmed
    .replace(/[^A-Za-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  return !(words.length > 0 && words.every((word) => allowedBrandTokens.has(word)));
}

function checkSourceFile(absolute) {
  const path = relative(root, absolute).split('\\').join('/');
  if (ignoredPrefixes.some((prefix) => path.startsWith(prefix))) return;
  const source = readFileSync(absolute, 'utf8');

  if (/[\u0600-\u06FF]/.test(source)) {
    errors.push(`${path}: Arabic UI literal outside the dictionaries/default content`);
  }
  if (!path.endsWith('.tsx')) return;

  const sourceFile = ts.createSourceFile(
    path,
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );

  const reportUiCopy = (text, kind, node) => {
    if (!looksLikeUiCopy(text)) return;
    const { line } = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile));
    errors.push(`${path}:${line + 1}: hardcoded ${kind} "${text.trim()}"`);
  };

  const visit = (node) => {
    if (ts.isJsxText(node)) {
      reportUiCopy(node.text, 'JSX text', node);
    }
    if (
      ts.isJsxAttribute(node) &&
      uiAttributeNames.has(node.name.getText(sourceFile)) &&
      node.initializer &&
      ts.isStringLiteral(node.initializer)
    ) {
      reportUiCopy(node.initializer.text, 'UI attribute', node);
    }
    if (
      ts.isStringLiteral(node) &&
      node.parent &&
      ts.isJsxExpression(node.parent)
    ) {
      reportUiCopy(node.text, 'JSX expression text', node);
    }
    ts.forEachChild(node, visit);
  };

  visit(sourceFile);
}

for (const file of walk(join(root, 'src'))) {
  checkSourceFile(file);
}

if (statSync(dictionaryPath).size === 0) {
  errors.push('Dictionary file is empty.');
}

if (errors.length > 0) {
  for (const error of errors) console.error(`ERROR ${error}`);
  process.exit(1);
}

console.log(
  `i18n check passed: ${arEntries.size} keys in ar/en, no hardcoded UI literals in src.`,
);
