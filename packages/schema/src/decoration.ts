import { z } from 'zod';
import {
  ATTRIBUTE_NAME,
  DECORATION_ANCHORS,
  DECORATION_COLORS,
  decorationCanContain,
  isDecorationTag,
  REFERENCE,
  RULES,
  type DecorationTag,
} from './decoration-rules.ts';
import { id, uniqueIds } from './fields.ts';
import { LIMITS } from './limits.ts';
import { jsonBytes } from './size.ts';

export interface DecorationNode {
  tag: DecorationTag;
  attrs: Record<string, string | number>;
  children?: DecorationNode[] | undefined;
}

const PAINT_ATTRIBUTES = ['fill', 'stroke'] as const;

interface Walked {
  node: DecorationNode;
  clipped: boolean;
}

type Path = (string | number)[];
type Report = (path: Path, message: string) => void;

const NODE_KEYS = ['tag', 'attrs', 'children'];

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function attributesHold(tag: DecorationTag, attrs: Record<string, unknown>, report: Report) {
  const { attrs: allowed, required } = RULES[tag];
  for (const [name, value] of Object.entries(attrs)) {
    const check = ATTRIBUTE_NAME.test(name) ? allowed.get(name) : undefined;
    if (!check) report(['attrs', name], 'is not an allowed attribute');
    else if (!check(value)) report(['attrs', name], 'has an invalid value');
  }
  for (const name of required) {
    if (!Object.hasOwn(attrs, name)) report(['attrs', name], 'is required');
  }
}

interface Place {
  path: Path;
  depth: number;
  parent: DecorationTag | undefined;
  clipped: boolean;
}

function collect(value: unknown, place: Place, into: Walked[], report: Report) {
  const { path, depth, parent, clipped } = place;
  if (depth >= LIMITS.decorationDepth) {
    report(path, 'is nested too deep');
    return;
  }
  if (!isObject(value)) {
    report(path, 'must be an object');
    return;
  }
  for (const key of Object.keys(value)) {
    if (!NODE_KEYS.includes(key)) report([...path, key], 'is not allowed');
  }
  const { tag, attrs, children } = value;
  if (typeof tag !== 'string' || !isDecorationTag(tag)) {
    report([...path, 'tag'], 'is not an allowed element');
    return;
  }
  if (parent !== undefined && !decorationCanContain(parent, tag)) {
    report([...path, 'tag'], 'is not allowed here');
  }
  if (isObject(attrs))
    attributesHold(tag, attrs, (inner, message) => {
      report([...path, ...inner], message);
    });
  else report([...path, 'attrs'], 'must be an object');
  if (children !== undefined && !Array.isArray(children)) {
    report([...path, 'children'], 'must be a list');
    return;
  }
  into.push({ node: value as unknown as DecorationNode, clipped });
  const list: unknown[] = children ?? [];
  if (list.length > LIMITS.decorationNodes) {
    report([...path, 'children'], 'has too many elements');
    return;
  }
  list.forEach((child, index) => {
    collect(
      child,
      {
        path: [...path, 'children', index],
        depth: depth + 1,
        parent: tag,
        clipped: clipped || tag === 'clipPath',
      },
      into,
      report,
    );
  });
}

const referenceOf = (value: unknown) =>
  typeof value === 'string' ? REFERENCE.exec(value)?.[1] : undefined;

type Refuse = (message: string) => void;

function idOwners(nodes: readonly Walked[], refuse: Refuse) {
  const owners = new Map<string, DecorationTag>();
  for (const { node } of nodes) {
    const name = node.attrs.id;
    if (typeof name !== 'string') continue;
    if (owners.has(name)) refuse('repeats an id');
    owners.set(name, node.tag);
  }
  return owners;
}

function checkReferences(
  nodes: readonly Walked[],
  owners: ReadonlyMap<string, DecorationTag>,
  refuse: Refuse,
) {
  for (const { node, clipped } of nodes) {
    const clip = referenceOf(node.attrs['clip-path']);
    if (clip !== undefined && (clipped || owners.get(clip) !== 'clipPath')) {
      refuse('points to a missing clip path');
    }
    for (const name of PAINT_ATTRIBUTES) {
      const target = referenceOf(node.attrs[name]);
      if (target === undefined) continue;
      const kind = owners.get(target);
      if (kind !== 'linearGradient' && kind !== 'radialGradient') {
        refuse('points to a missing paint');
      }
    }
  }
}

function checkTree(nodes: readonly Walked[], refuse: Refuse) {
  if (nodes[0]?.node.tag !== 'svg') refuse('must start with svg');
  if (nodes.length > LIMITS.decorationNodes) refuse('has too many elements');
  checkReferences(nodes, idOwners(nodes, refuse), refuse);
}

function checkArt(value: unknown, context: z.RefinementCtx) {
  const state = { broken: false };
  const report: Report = (path, message) => {
    state.broken = true;
    context.addIssue({ code: 'custom', path, message, continue: false });
  };
  const nodes: Walked[] = [];
  collect(value, { path: [], depth: 0, parent: undefined, clipped: false }, nodes, report);
  if (!state.broken)
    checkTree(nodes, (message) => {
      report([], message);
    });
}

export const decorationArt = z
  .unknown()
  .superRefine(checkArt)
  .transform((value) => value as DecorationNode);

const sizes = new WeakMap<object, number>();

function bytesOf(entry: object) {
  const known = sizes.get(entry);
  if (known !== undefined) return known;
  const size = jsonBytes(entry);
  sizes.set(entry, size);
  return size;
}

export const decoration = z
  .strictObject({
    id,
    anchor: z.enum(DECORATION_ANCHORS),
    size: z.int().min(LIMITS.decorationSizeMin).max(LIMITS.decorationSize),
    rotation: z.int().min(-LIMITS.decorationRotation).max(LIMITS.decorationRotation),
    opacity: z.int().min(LIMITS.decorationOpacityMin).max(100),
    art: decorationArt,
  })
  .refine((entry) => bytesOf(entry) <= LIMITS.decorationBytes, 'is too large')
  .refine(
    (entry) => entry.anchor !== 'behind-title' || entry.opacity <= LIMITS.decorationTitleOpacity,
    'is too opaque behind the title',
  );

export const decorations = z
  .array(decoration)
  .max(LIMITS.decorationsPerPage)
  .refine(uniqueIds, 'repeats an id');

export type Decoration = z.infer<typeof decoration>;
export type DecorationAnchor = (typeof DECORATION_ANCHORS)[number];
export type DecorationColor = (typeof DECORATION_COLORS)[number];

interface Decorated {
  decorations?: readonly Decoration[] | undefined;
}

const decorationsOf = (sections: readonly Decorated[]) =>
  sections.flatMap((section) => section.decorations ?? []);

export const decorationCount = (sections: readonly Decorated[]) => decorationsOf(sections).length;

export const decorationBytesTotal = (sections: readonly Decorated[]) =>
  decorationsOf(sections).reduce((total, entry) => total + bytesOf(entry), 0);

export const decorationIdsHold = (sections: readonly Decorated[]) =>
  uniqueIds(decorationsOf(sections));

const DATA_ATTRIBUTES = ['d', 'points'];

const childrenOf = (node: unknown): readonly unknown[] =>
  isObject(node) && Array.isArray(node.children) ? (node.children as unknown[]) : [];

function sumTree(
  node: unknown,
  depth: number,
  count: (node: Record<string, unknown>) => number,
): number {
  if (!isObject(node) || depth >= LIMITS.decorationDepth) return 0;
  return (
    count(node) +
    childrenOf(node).reduce<number>((sum, child) => sum + sumTree(child, depth + 1, count), 0)
  );
}

const dataChars = (node: Record<string, unknown>) =>
  isObject(node.attrs)
    ? DATA_ATTRIBUTES.reduce((sum, name) => {
        const value = (node.attrs as Record<string, unknown>)[name];
        return typeof value === 'string' ? sum + value.length : sum;
      }, 0)
    : 0;

export const decorationDataTotal = (sections: readonly Decorated[]) =>
  decorationsOf(sections).reduce((total, entry) => total + sumTree(entry.art, 0, dataChars), 0);

export const decorationShapes = (entry: Decoration) => sumTree(entry.art, 0, () => 1);

export const decorationNodeTotal = (sections: readonly Decorated[]) =>
  decorationsOf(sections).reduce((total, entry) => total + decorationShapes(entry), 0);
