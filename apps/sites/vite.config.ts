import { appViteConfig } from '@marea/worker-kit/vite';
import { existsSync } from 'node:fs';
import { mkdir, readFile, rename } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { mergeConfig, type Plugin } from 'vite';

const SCRIPT_LINK = /\.\/([\w.-]+\.js)/g;

async function movePartsToClient(entry: string, from: string, to: string) {
  await mkdir(to, { recursive: true });
  const pending = [entry];
  const moved = new Set<string>();
  for (const code of pending) {
    for (const [, name] of code.matchAll(SCRIPT_LINK)) {
      if (name === undefined || moved.has(name) || !existsSync(join(from, name))) continue;
      moved.add(name);
      pending.push(await readFile(join(from, name), 'utf8'));
      await rename(join(from, name), join(to, name));
    }
  }
}

function sitePartsToClient(): Plugin {
  return {
    name: 'sites:parts-to-client',
    apply: 'build',
    async writeBundle(options, bundle) {
      if (this.environment.name !== 'ssr' || options.dir === undefined) return;
      const entry = Object.values(bundle).find(
        (file) => file.type === 'asset' && /\/site-[\w-]+\.js$/.test(file.fileName),
      );
      if (entry?.type !== 'asset' || typeof entry.source !== 'string') return;
      await movePartsToClient(
        entry.source,
        join(options.dir, 'assets'),
        resolve(options.dir, '../client/assets'),
      );
    },
  };
}

export default mergeConfig(appViteConfig(5174, [sitePartsToClient()]), {
  optimizeDeps: { entries: ['client/*.{ts,tsx}'] },
  worker: { format: 'es' },
});
