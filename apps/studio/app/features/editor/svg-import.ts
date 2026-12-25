import type { DecorationInks } from '@marea/blocks';
import {
  decorationArtSchema,
  decorationAttributeHolds,
  decorationCanContain,
  isDecorationTag,
  LIMITS,
  type DecorationColor,
  type DecorationNode,
  type DecorationTag,
} from '@marea/schema';

interface DroppedPart {
  kind: 'element' | 'attribute';
  name: string;
}

export type SvgImport =
  | { ok: true; art: DecorationNode; dropped: DroppedPart[] }
  | { ok: false; reason: 'parse' | 'not-svg' | 'invalid' };

type Rgb = readonly [number, number, number];
type Value = string | number;

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
const SOURCE_FACTOR = 4;
const SILENT = new Set(['version', 'xml:space']);
const PAINTS = ['fill', 'stroke', 'stop-color'];
const NUMBER = /^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[-+]?\d+)?$/i;
const UNIT = /(?:px|%)$/;
const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const FUNCTION = /^rgb\((\d{1,3})[ ,]+(\d{1,3})[ ,]+(\d{1,3})\)$/i;
const REFERENCE = /^url\(\s*#([^)\s]+)\s*\)$/;
const NAMED = new Map<string, Rgb>([
  ['black', [0, 0, 0]],
  ['white', [255, 255, 255]],
]);

function rgbOf(value: string): Rgb | undefined {
  const named = NAMED.get(value.toLowerCase());
  if (named) return named;
  const hex = HEX.exec(value)?.[1];
  if (hex !== undefined) {
    const full = hex.length === 3 ? hex.replaceAll(/[0-9a-f]/gi, (digit) => digit + digit) : hex;
    return [0, 2, 4].map((start) =>
      Number.parseInt(full.slice(start, start + 2), 16),
    ) as unknown as Rgb;
  }
  const parts = FUNCTION.exec(value);
  if (!parts) return undefined;
  const channels = [parts[1], parts[2], parts[3]].map(Number);
  return channels.every((channel) => channel <= 255) ? (channels as unknown as Rgb) : undefined;
}

const distance = (a: Rgb, b: Rgb) =>
  a.reduce((sum, channel, index) => sum + (channel - (b[index] ?? 0)) ** 2, 0);

function colorOf(value: string, inks: DecorationInks): DecorationColor | 'none' | undefined {
  const lower = value.toLowerCase();
  if (lower === 'none' || lower === 'transparent') return 'none';
  if (lower === 'currentcolor') return 'ink';
  const wanted = rgbOf(value);
  if (!wanted) return undefined;
  let best: DecorationColor | undefined;
  let nearest = Number.POSITIVE_INFINITY;
  for (const [token, hex] of Object.entries(inks) as [DecorationColor, string][]) {
    const have = rgbOf(hex);
    const gap = have ? distance(wanted, have) : Number.POSITIVE_INFINITY;
    if (gap < nearest) {
      nearest = gap;
      best = token;
    }
  }
  return best;
}

function numberOf(value: string): number | undefined {
  const plain = value.replace(UNIT, '');
  if (!NUMBER.test(plain)) return undefined;
  const parsed = Number.parseFloat(plain);
  return value.endsWith('%') ? parsed / 100 : parsed;
}

interface Context {
  inks: DecorationInks;
  ids: Map<string, string>;
  dropped: DroppedPart[];
  visited: number;
  overflow: boolean;
}

function choices(name: string, raw: string, context: Context): Value[] {
  const value = raw.trim();
  if (name === 'id') return [context.ids.get(value) ?? ''];
  const target = REFERENCE.exec(value)?.[1];
  if (target !== undefined) {
    const renamed = context.ids.get(target);
    return renamed === undefined ? [] : [`url(#${renamed})`];
  }
  const list: Value[] = [];
  const color = PAINTS.includes(name) ? colorOf(value, context.inks) : undefined;
  if (color !== undefined) list.push(color);
  const number = numberOf(value);
  if (number !== undefined) list.push(number);
  list.push(value);
  return list;
}

const isRootSize = (tag: DecorationTag, name: string) =>
  tag === 'svg' && (name === 'width' || name === 'height');

function attributesOf(element: Element, tag: DecorationTag, context: Context) {
  const attrs: Record<string, Value> = {};
  for (const { name, value } of Array.from(element.attributes)) {
    if (name.startsWith('xmlns') || SILENT.has(name) || isRootSize(tag, name)) continue;
    const kept = choices(name, value, context).find((choice) =>
      decorationAttributeHolds(tag, name, choice),
    );
    if (kept === undefined) context.dropped.push({ kind: 'attribute', name });
    else attrs[name] = kept;
  }
  return attrs;
}

function withViewBox(element: Element, attrs: Record<string, Value>) {
  if ('viewBox' in attrs) return attrs;
  const width = numberOf(element.getAttribute('width') ?? '');
  const height = numberOf(element.getAttribute('height') ?? '');
  if (width === undefined || height === undefined) return attrs;
  const viewBox = `0 0 ${String(width)} ${String(height)}`;
  return decorationAttributeHolds('svg', 'viewBox', viewBox) ? { ...attrs, viewBox } : attrs;
}

function convert(
  element: Element,
  parent: DecorationTag | undefined,
  context: Context,
  depth: number,
): DecorationNode | undefined {
  const tag = element.localName;
  const allowed =
    isDecorationTag(tag) &&
    element.namespaceURI === SVG_NAMESPACE &&
    (parent === undefined || decorationCanContain(parent, tag));
  if (!allowed) {
    context.dropped.push({ kind: 'element', name: tag });
    return undefined;
  }
  context.visited += 1;
  if (depth >= LIMITS.decorationDepth || context.visited > LIMITS.decorationNodes) {
    context.overflow = true;
    return undefined;
  }
  const found = attributesOf(element, tag, context);
  const attrs = parent === undefined ? withViewBox(element, found) : found;
  const children = Array.from(element.children)
    .map((child) => convert(child, tag, context, depth + 1))
    .filter((child) => child !== undefined);
  return children.length > 0 ? { tag, attrs, children } : { tag, attrs };
}

function renamedIds(root: Element) {
  const ids = new Map<string, string>();
  for (const element of Array.from(root.querySelectorAll('[id]'))) {
    const original = element.getAttribute('id') ?? '';
    if (original !== '' && !ids.has(original)) ids.set(original, `i${String(ids.size + 1)}`);
  }
  return ids;
}

const ENTITY = /<!ENTITY/i;

const refused = (reason: 'parse' | 'not-svg' | 'invalid'): SvgImport => ({ ok: false, reason });

function read(text: string, inks: DecorationInks): SvgImport {
  const parsed = new DOMParser().parseFromString(text, 'image/svg+xml');
  const root = parsed.documentElement;
  if (parsed.getElementsByTagName('parsererror').length > 0) return refused('parse');
  if (root.localName !== 'svg' || root.namespaceURI !== SVG_NAMESPACE) return refused('not-svg');
  const context: Context = {
    inks,
    ids: renamedIds(root),
    dropped: [],
    visited: 0,
    overflow: false,
  };
  const art = convert(root, undefined, context, 0);
  const checked = art === undefined ? undefined : decorationArtSchema.safeParse(art);
  if (context.overflow || !checked?.success) return refused('invalid');
  return { ok: true, art: checked.data, dropped: context.dropped };
}

export function importSvg(text: string, inks: DecorationInks): SvgImport {
  if (text.length > LIMITS.decorationBytes * SOURCE_FACTOR || ENTITY.test(text)) {
    return refused('invalid');
  }
  try {
    return read(text, inks);
  } catch {
    return refused('invalid');
  }
}
