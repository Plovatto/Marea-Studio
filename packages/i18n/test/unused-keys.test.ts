import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import * as catalogs from '../src/catalogs';

const REPOSITORY = fileURLToPath(new URL('../../../', import.meta.url));
const SOURCE_ROOTS = ['apps', 'packages', 'e2e'];
const SOURCE_FILE = /\.(ts|tsx|mjs|js)$/;
const TEST_FILE = /\.(test|spec)\./;
const SKIPPED_FOLDERS = new Set([
  'node_modules',
  'dist',
  'build',
  '.react-router',
  '.wrangler',
  '.turbo',
]);
const CATALOG_FOLDER = ['packages', 'i18n', 'src', 'catalogs'].join(sep);

const BUILT_FROM_TEMPLATES = [
  /^effects\./,
  /^apps\.asaasKey(Label|ReplaceLabel|Replace|Remove|Connect)$/,
  /^studio\.aiKey(Label|ReplaceLabel|Replace|Remove|Connect)$/,
  /^phone\.hint\dBody$/,
  /^sites\.(notFound|error|unavailable)\.(title|body)$/,
  /^templates\.(benefit|step|stack|testimonial)\d(Title|Text)$/,
  /^templates\.(plan\d(Name|Feature\d)|question\d|answer\d|wheel\d|tag\d)$/,
];

function sourceFiles(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) {
      if (SKIPPED_FOLDERS.has(entry.name) || path.endsWith(CATALOG_FOLDER)) return [];
      return sourceFiles(path);
    }
    return SOURCE_FILE.test(entry.name) && !TEST_FILE.test(entry.name) ? [path] : [];
  });
}

function readSources(): string {
  return SOURCE_ROOTS.map((root) => join(REPOSITORY, root))
    .filter((root) => existsSync(root))
    .flatMap(sourceFiles)
    .map((path) => readFileSync(path, 'utf8'))
    .join('\n');
}

function isReferenced(sources: string, catalogName: string, key: string): boolean {
  return (
    BUILT_FROM_TEMPLATES.some((pattern) => pattern.test(`${catalogName}.${key}`)) ||
    ["'", '"', '`'].some((quote) => sources.includes(`${quote}${key}${quote}`))
  );
}

it('has no catalog key that nothing refers to', () => {
  const sources = readSources();
  const unused = Object.entries(catalogs).flatMap(([name, catalog]) =>
    Object.keys(catalog.messages['pt-BR'])
      .filter((key) => !isReferenced(sources, name, key))
      .map((key) => `${name}.${key}`),
  );

  expect(unused).toEqual([]);
});
