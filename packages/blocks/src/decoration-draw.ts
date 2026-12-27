import {
  decorationAttributeHolds,
  decorationCanContain,
  isDecorationTag,
} from '@marea/schema/values';
import type { DecorationColor, DecorationNode, DecorationTag } from '@marea/schema';
import { pagePalette } from './colors.ts';
import type { BlockSite } from './types.ts';

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
const REFERENCE = /^url\(#([a-z][a-z0-9-]*)\)$/;
const ID_PREFIX = 'mb-deco-';
const INK_ATTRIBUTES = ['fill', 'stroke', 'stop-color'];

export type DecorationInks = Readonly<Record<DecorationColor, string>>;

export function decorationInks(
  theme: Pick<BlockSite['theme'], 'accent' | 'accent2' | 'pageBg'>,
): DecorationInks {
  return {
    accent: theme.accent,
    accent2: theme.accent2,
    page: theme.pageBg,
    ink: pagePalette(theme.pageBg, theme.accent).fg,
  };
}

function valueOf(name: string, value: string | number, scope: string, inks: DecorationInks) {
  if (typeof value === 'number') return String(value);
  if (name === 'id') return `${ID_PREFIX}${scope}-${value}`;
  const target = REFERENCE.exec(value)?.[1];
  if (target !== undefined) return `url(#${ID_PREFIX}${scope}-${target})`;
  const ink = INK_ATTRIBUTES.includes(name)
    ? Object.entries(inks).find(([key]) => key === value)
    : undefined;
  return ink ? ink[1] : value;
}

function draw(
  node: DecorationNode,
  parent: DecorationTag | undefined,
  scope: string,
  inks: DecorationInks,
  doc: Document,
): SVGElement | undefined {
  if (!isDecorationTag(node.tag)) return undefined;
  if (parent !== undefined && !decorationCanContain(parent, node.tag)) return undefined;
  const element = doc.createElementNS(SVG_NAMESPACE, node.tag);
  for (const [name, value] of Object.entries(node.attrs)) {
    if (decorationAttributeHolds(node.tag, name, value)) {
      element.setAttribute(name, valueOf(name, value, scope, inks));
    }
  }
  for (const child of node.children ?? []) {
    const drawn = draw(child, node.tag, scope, inks, doc);
    if (drawn) element.appendChild(drawn);
  }
  return element;
}

export function drawDecoration(
  art: DecorationNode,
  scope: string,
  inks: DecorationInks,
  doc: Document = document,
): SVGElement | undefined {
  if (art.tag !== 'svg') return undefined;
  const root = draw(art, undefined, scope, inks, doc);
  if (!root) return undefined;
  if (!root.hasAttribute('fill')) root.setAttribute('fill', inks.ink);
  root.setAttribute('aria-hidden', 'true');
  root.setAttribute('focusable', 'false');
  return root;
}
