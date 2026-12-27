import { describe, expect, it } from 'vitest';

const sources = import.meta.glob<string>('../../schema/src/*.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
});

const SOURCE_DIR = '../../schema/src/';
const IMPORT = /^(?:import|export)\b[^'"]*?from\s*'([^']+)'|^import\s*'([^']+)'/gmu;
const TYPE_ONLY = /^(?:import|export)\s+type\b/u;

function importsOf(file: string) {
  return [...(sources[file] ?? '').matchAll(IMPORT)]
    .filter((match) => !TYPE_ONLY.test(match[0]))
    .map((match) => match[1] ?? match[2] ?? '');
}

function closureOf(entry: string) {
  const seen = new Set<string>();
  const pending = [entry];
  for (const file of pending) {
    if (seen.has(file)) continue;
    seen.add(file);
    for (const target of importsOf(file)) {
      if (target.startsWith('./')) pending.push(`${SOURCE_DIR}${target.slice(2)}`);
    }
  }
  return [...seen];
}

describe('values entry point of the schema package', () => {
  const files = closureOf(`${SOURCE_DIR}values.ts`);

  it('reaches no module that imports Zod', () => {
    const importers = files.filter((file) =>
      importsOf(file).some((target) => target === 'zod' || target.startsWith('zod/')),
    );

    expect(files.length).toBeGreaterThan(10);
    expect(files.every((file) => file in sources)).toBe(true);
    expect(importers).toEqual([]);
  });

  it('never reaches the main entry point', () => {
    expect(files).not.toContain(`${SOURCE_DIR}index.ts`);
  });
});
