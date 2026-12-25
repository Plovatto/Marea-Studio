import { decorationShapes, type Decoration, type Site } from '@marea/schema';

export const block = (tag: string, lines: readonly string[]) =>
  [`<${tag}>`, ...lines.map((line) => `- ${line}`), `</${tag}>`].join('\n');

export const prompt = (...blocks: readonly string[]) => blocks.join('\n\n');

export function cachedBy<Key, Value>(build: (key: Key) => Value) {
  const known = new Map<Key, Value>();
  return (key: Key): Value => {
    const value = known.get(key) ?? build(key);
    known.set(key, value);
    return value;
  };
}

const drawingSummary = (drawing: Decoration) => ({
  id: drawing.id,
  anchor: drawing.anchor,
  size: drawing.size,
  rotation: drawing.rotation,
  opacity: drawing.opacity,
  shapes: decorationShapes(drawing),
});

export function pageForModel(site: Site) {
  const sections = site.sections.map((section) =>
    section.decorations === undefined
      ? section
      : { ...section, decorations: section.decorations.map(drawingSummary) },
  );
  return JSON.stringify({ ...site, sections, translations: undefined });
}
