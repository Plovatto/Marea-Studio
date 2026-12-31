import { describe, expect, it } from 'vitest';
import entry from '../src/styles.css?raw';
import { orderedPaths } from './styles-source.ts';

describe('the stylesheet entry', () => {
  it('imports every part in src/styles once, in file name order', () => {
    const imported = Array.from(
      entry.matchAll(/@import '\.\/(styles\/[^']+)';/gu),
      (match) => match[1],
    );

    expect(imported).toEqual(orderedPaths.map((path) => path.replace('../src/', '')));
  });
});
