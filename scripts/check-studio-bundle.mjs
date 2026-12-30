import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import { fileURLToPath, URL } from 'node:url';
import { gzipSync } from 'node:zlib';

const CLIENT = fileURLToPath(new URL('../apps/studio/build/client', import.meta.url));
const DEFAULT_BUDGET = 223_000;
const LOCALE_CHUNK_BUDGET = 40_000;
const LOCALE_CHUNK = /^(?:pt-BR|en|es|fr|de|it|nl|pl|tr|ja|ko|zh-Hans)-[\w-]+\.js$/;
const SITE_CHUNK_BUDGET = 4_200;
const SITE_CHUNK = /^site-(?:pt-BR|en|es|fr|de|it|nl|pl|tr|ja|ko|zh-Hans)-[\w-]+\.js$/;
const LOCALE_COUNT = 12;
const BUDGETS = { 'routes/editor': 305_000, 'routes/start': 197_000 };

const assets = join(CLIENT, 'assets');
const manifestFile = readdirSync(assets).find((name) => name.startsWith('manifest-'));
if (!manifestFile) {
  process.stderr.write(
    'studio bundle check: no client manifest, run the studio build first' + '\n',
  );
  process.exit(1);
}
const source = readFileSync(join(assets, manifestFile), 'utf8');
const manifest = JSON.parse(
  source
    .slice(source.indexOf('=') + 1)
    .trim()
    .replace(/;$/, ''),
);

const gzipBytes = (url) => gzipSync(readFileSync(join(CLIENT, url))).length;

const failures = [];
for (const [id, route] of Object.entries(manifest.routes)) {
  const urls = new Set([
    manifest.entry.module,
    ...manifest.entry.imports,
    manifest.routes.root.module,
    ...manifest.routes.root.imports,
    route.module,
    ...route.imports,
  ]);
  let total = 0;
  for (const url of urls) total += gzipBytes(url);
  const budget = BUDGETS[id] ?? DEFAULT_BUDGET;
  if (total > budget) failures.push(`${id}: ${total} bytes gzip over the ${budget} budget`);
}

const localeChunks = readdirSync(assets).filter((name) => LOCALE_CHUNK.test(name));
if (localeChunks.length !== LOCALE_COUNT) {
  failures.push(`expected ${LOCALE_COUNT} locale chunks, found ${localeChunks.length}`);
}
for (const name of localeChunks) {
  const total = gzipBytes(join('assets', name));
  if (total > LOCALE_CHUNK_BUDGET) {
    failures.push(`${name}: ${total} bytes gzip over the ${LOCALE_CHUNK_BUDGET} locale budget`);
  }
}

const siteChunks = readdirSync(assets).filter((name) => SITE_CHUNK.test(name));
if (siteChunks.length !== LOCALE_COUNT) {
  failures.push(`expected ${LOCALE_COUNT} site text chunks, found ${siteChunks.length}`);
}
for (const name of siteChunks) {
  const total = gzipBytes(join('assets', name));
  if (total > SITE_CHUNK_BUDGET) {
    failures.push(`${name}: ${total} bytes gzip over the ${SITE_CHUNK_BUDGET} site text budget`);
  }
}

if (failures.length > 0) {
  process.stderr.write(`studio bundle check failed:\n${failures.join('\n')}` + '\n');
  process.exit(1);
}
process.stdout.write(
  `studio bundle check passed for ${Object.keys(manifest.routes).length} routes` + '\n',
);
