import { existsSync } from 'node:fs';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import type { Plugin } from 'vite';

const VIRTUAL = 'virtual:site-parts';
const RESOLVED = `\0${VIRTUAL}`;
const PLACEHOLDER = 'SITE_PARTS_PLACEHOLDER';
const SCRIPT_LINK = /\.\/([\w.-]+\.js)/g;
const PART_FILE = /^(.+)-[\w-]{8}\.js$/;

const linksOf = (code: string, from: string) =>
  [...code.matchAll(SCRIPT_LINK)].flatMap(([, name]) =>
    name !== undefined && existsSync(join(from, name)) ? [name] : [],
  );

async function closureOf(file: string, from: string, entry: string) {
  const files = new Set([file]);
  const pending = [file];
  for (const next of pending) {
    for (const linked of linksOf(await readFile(join(from, next), 'utf8'), from)) {
      if (linked !== entry && !files.has(linked)) {
        files.add(linked);
        pending.push(linked);
      }
    }
  }
  return [...files];
}

async function movePartsToClient(entryFile: string, entry: string, from: string, to: string) {
  await mkdir(to, { recursive: true });
  const closures = new Map<string, string[]>();
  for (const file of linksOf(entry, from)) {
    if (file !== entryFile) closures.set(file, await closureOf(file, from, entryFile));
  }
  for (const file of new Set([...closures.values()].flat())) {
    await rename(join(from, file), join(to, file));
  }
  return [...closures].flatMap(([file, files]) => {
    const name = PART_FILE.exec(file)?.[1];
    return name === undefined ? [] : [`${name}=${files.join(',')}`];
  });
}

export function sitePartsPlugin(): Plugin {
  return {
    name: 'sites:parts',
    resolveId: (id) => (id === VIRTUAL ? RESOLVED : undefined),
    load: (id) => (id === RESOLVED ? `export default '${PLACEHOLDER}';` : undefined),
    async writeBundle(options, bundle) {
      if (this.environment.name !== 'ssr' || options.dir === undefined) return;
      const entry = Object.values(bundle).find(
        (file) => file.type === 'asset' && /\/site-[\w-]+\.js$/.test(file.fileName),
      );
      if (entry?.type !== 'asset' || typeof entry.source !== 'string') return;
      const manifest = await movePartsToClient(
        basename(entry.fileName),
        entry.source,
        join(options.dir, 'assets'),
        resolve(options.dir, '../client/assets'),
      );
      for (const file of Object.values(bundle)) {
        if (file.type !== 'chunk' || !file.code.includes(PLACEHOLDER)) continue;
        const path = join(options.dir, file.fileName);
        await writeFile(
          path,
          (await readFile(path, 'utf8')).replace(PLACEHOLDER, manifest.join(';')),
        );
      }
    },
  };
}
