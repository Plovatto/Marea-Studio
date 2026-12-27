import { faceOf, fontFace, fontId, type Face } from '@marea/blocks/font-face';
import { FONTS } from '@marea/schema';
import { readFile, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import type { Plugin } from 'vite';

const VIRTUAL = 'virtual:font-styles';
const RESOLVED = `\0${VIRTUAL}`;
const PLACEHOLDER = 'FONT_STYLES_PLACEHOLDER';

function facesById(bundle: Record<string, { type: string; fileName: string }>) {
  const byId = new Map<string, Face[]>();
  for (const file of Object.values(bundle)) {
    const original = 'originalFileNames' in file ? (file.originalFileNames as string[]) : [];
    const source = original[0]?.replaceAll('\\', '/');
    if (file.type !== 'asset' || !file.fileName.endsWith('.woff2') || source === undefined)
      continue;
    const { id, face } = faceOf(source, `./${basename(file.fileName)}`);
    byId.set(id, [...(byId.get(id) ?? []), face]);
  }
  return byId;
}

export function fontStylesPlugin(): Plugin {
  let manifest = '';
  return {
    name: 'sites:font-styles',
    resolveId: (id) => (id === VIRTUAL ? RESOLVED : undefined),
    load: (id) => (id === RESOLVED ? `export default '${PLACEHOLDER}';` : undefined),
    generateBundle(_options, bundle) {
      if (this.environment.name !== 'ssr') return;
      const byId = facesById(bundle);
      const entries: string[] = [];
      for (const family of FONTS) {
        const faces = byId.get(fontId(family)) ?? [];
        if (faces.length === 0) continue;
        const reference = this.emitFile({
          type: 'asset',
          name: `font-${fontId(family)}.css`,
          source: faces.map((face) => fontFace(family, face)).join('\n'),
        });
        entries.push(`${family}=${this.getFileName(reference)}`);
      }
      manifest = entries.join(';');
    },
    async writeBundle(options, bundle) {
      if (this.environment.name !== 'ssr' || options.dir === undefined) return;
      for (const file of Object.values(bundle)) {
        if (file.type !== 'chunk' || !file.code.includes(PLACEHOLDER)) continue;
        const path = join(options.dir, file.fileName);
        await writeFile(path, (await readFile(path, 'utf8')).replace(PLACEHOLDER, manifest));
      }
    },
  };
}
