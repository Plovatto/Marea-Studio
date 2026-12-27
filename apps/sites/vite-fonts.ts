import { faceOf, fontFace, fontId, type Face } from '@marea/blocks/font-face';
import { FONTS } from '@marea/schema';
import { existsSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import type { Plugin } from 'vite';

const VIRTUAL = 'virtual:font-styles';
const RESOLVED = `\0${VIRTUAL}`;
const PLACEHOLDER = 'FONT_STYLES_PLACEHOLDER';

interface Output {
  type: string;
  fileName: string;
}

function facesById(bundle: Record<string, Output>) {
  const byId = new Map<string, Face[]>();
  let fontFiles = 0;
  let faces = 0;
  for (const file of Object.values(bundle)) {
    if (file.type !== 'asset' || !file.fileName.endsWith('.woff2')) continue;
    fontFiles += 1;
    const originals = 'originalFileNames' in file ? (file.originalFileNames as string[]) : [];
    for (const original of originals) {
      const { id, face } = faceOf(original.replaceAll('\\', '/'), `./${basename(file.fileName)}`);
      if (id === '') continue;
      faces += 1;
      byId.set(id, [...(byId.get(id) ?? []), face]);
    }
  }
  return { byId, fontFiles, faces };
}

export function fontStylesPlugin(): Plugin {
  const emitted: string[] = [];
  return {
    name: 'sites:font-styles',
    resolveId: (id) => (id === VIRTUAL ? RESOLVED : undefined),
    load: (id) => (id === RESOLVED ? `export default '${PLACEHOLDER}';` : undefined),
    generateBundle(_options, bundle) {
      if (this.environment.name !== 'ssr') return;
      const { byId, fontFiles, faces } = facesById(bundle);
      if (fontFiles === 0 || faces < fontFiles) {
        this.error(`font styles: ${String(faces)} faces read from ${String(fontFiles)} font files`);
      }
      const entries: string[] = [];
      for (const family of FONTS) {
        const familyFaces = byId.get(fontId(family)) ?? [];
        if (familyFaces.length === 0) this.error(`font styles: no font files for ${family}`);
        const reference = this.emitFile({
          type: 'asset',
          name: `font-${fontId(family)}.css`,
          source: familyFaces.map((face) => fontFace(family, face)).join('\n'),
        });
        const fileName = this.getFileName(reference);
        emitted.push(fileName);
        entries.push(`${family}=${fileName}`);
      }
      const holders = Object.values(bundle).filter(
        (file) => file.type === 'chunk' && 'code' in file && file.code.includes(PLACEHOLDER),
      );
      if (holders.length === 0) this.error('font styles: the Worker code does not read the list');
      for (const holder of holders) {
        if ('code' in holder) {
          holder.code = holder.code.replace(PLACEHOLDER, entries.join(';'));
        }
      }
    },
    buildApp: {
      order: 'post',
      async handler(builder) {
        const directory = (name: string) =>
          resolve(builder.config.root, builder.environments[name]?.config.build.outDir ?? '');
        for (const fileName of emitted) {
          if (!existsSync(join(directory('client'), fileName))) {
            throw new Error(`font styles: ${fileName} is missing from the client assets`);
          }
          await rm(join(directory('ssr'), fileName), { force: true });
        }
      },
    },
  };
}
