import {
  contrast,
  DECORATION_COLORS,
  mix,
  styleHidesDecorations,
  TEXT_CONTRAST,
} from '@marea/schema/values';
import type { Decoration, DecorationColor, DecorationNode } from '@marea/schema';
import type { DecorationInks } from './decoration-draw.ts';
import type { BlockSite, Section } from './types.ts';

export interface Reading {
  fg: string;
  muted: string;
  accentText: string;
  stops: readonly string[];
}

const STEP = 5;
const FLOOR = TEXT_CONTRAST + 0.25;
const PAINTS = ['fill', 'stroke', 'stop-color'];
const TEXT_ELEMENTS = ['texto', 'selo'];
const TRANSLUCENT_THEMES = ['vidro'];

const isToken = (value: unknown): value is DecorationColor =>
  DECORATION_COLORS.some((token) => token === value);

function tokensIn(node: DecorationNode, found: Set<DecorationColor>) {
  for (const name of PAINTS) {
    const value = node.attrs[name];
    if (isToken(value)) found.add(value);
  }
  for (const child of node.children ?? []) tokensIn(child, found);
}

function paintedWith(entries: readonly Decoration[]) {
  const found = new Set<DecorationColor>();
  for (const entry of entries) {
    tokensIn(entry.art, found);
    if (entry.art.attrs.fill === undefined) found.add('ink');
  }
  return [...found];
}

const covered = (entries: readonly Decoration[], scale: number) =>
  1 - entries.reduce((rest, entry) => rest * (1 - (entry.opacity * scale) / 10_000), 1);

export function opaqueTextGrounds(section: Section, theme: BlockSite['theme']) {
  if (TRANSLUCENT_THEMES.includes(theme.card) || TRANSLUCENT_THEMES.includes(theme.button)) {
    return false;
  }
  if (styleHidesDecorations(section.style)) return false;
  return !section.free.some(
    (element) => TEXT_ELEMENTS.includes(element.kind) && 'color' in element && element.color,
  );
}

export function legibleOpacities(
  entries: readonly Decoration[],
  reading: Reading,
  inks: DecorationInks,
): number[] {
  const colors = paintedWith(entries).map((token) => inks[token]);
  if (colors.length === 0) return entries.map((entry) => entry.opacity);
  const pairs = [reading.fg, reading.muted, reading.accentText].flatMap((text) =>
    reading.stops.map((stop) => ({
      text,
      stop,
      floor: Math.min(FLOOR, contrast(text, stop)),
    })),
  );
  for (let scale = 100; scale > 0; scale -= STEP) {
    const share = covered(entries, scale);
    const holds = pairs.every(({ text, stop, floor }) =>
      colors.every((color) => contrast(text, mix(stop, color, share)) >= floor),
    );
    if (holds) return entries.map((entry) => (entry.opacity * scale) / 100);
  }
  return entries.map(() => 0);
}

export const drawnOpacities = (
  allowed: boolean,
  entries: readonly Decoration[],
  reading: Reading,
  inks: DecorationInks,
): number[] => (allowed ? legibleOpacities(entries, reading, inks) : entries.map(() => 0));
