import { z } from 'zod';
import { id, uniqueIds } from './fields.ts';
import { LIMITS } from './limits.ts';
import { jsonBytes } from './size.ts';

export const DECORATION_ANCHORS = [
  'corner-tl',
  'corner-tr',
  'corner-bl',
  'corner-br',
  'edge-top',
  'edge-right',
  'edge-bottom',
  'edge-left',
  'behind-title',
  'between',
] as const;

export const DECORATION_COLORS = ['accent', 'accent2', 'page', 'ink'] as const;

export const DECORATION_TAGS = [
  'svg',
  'g',
  'path',
  'circle',
  'ellipse',
  'rect',
  'line',
  'polyline',
  'polygon',
  'defs',
  'linearGradient',
  'radialGradient',
  'stop',
  'clipPath',
] as const;

export type DecorationTag = (typeof DECORATION_TAGS)[number];

type Check = (value: unknown) => boolean;

const NUMBER = String.raw`[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?`;
const TOKEN = new RegExp(String.raw`[\s,]*(${NUMBER}|[A-Za-z])`, 'y');
const TRAILING = /^[\s,]*$/;
const LETTER = /^[A-Za-z]$/;
const REFERENCE = /^url\(#([a-z][a-z0-9-]{0,23})\)$/;
const ATTRIBUTE_NAME = /^[A-Za-z][A-Za-z0-9-]{0,31}$/;
const LOCAL_ID = /^[a-z][a-z0-9-]{0,23}$/;

const PATH_ARITY = new Map([
  ['m', 2],
  ['l', 2],
  ['h', 1],
  ['v', 1],
  ['c', 6],
  ['s', 4],
  ['q', 4],
  ['t', 2],
  ['a', 7],
  ['z', 0],
]);

const TRANSFORM_ARGUMENTS = new Map<string, readonly number[]>([
  ['translate', [1, 2]],
  ['scale', [1, 2]],
  ['rotate', [1, 3]],
  ['skewX', [1]],
  ['skewY', [1]],
]);

const MAX_TRANSFORMS = 6;
const MAX_TRANSFORM_LENGTH = 200;
const MAX_SKEW = 89;
const ARC_FLAGS = [3, 4];
const ARC_SIZE = 7;
const MIN_POINT_NUMBERS = 4;
const VIEW_BOX_NUMBERS = 4;

function tokens(text: string): string[] | undefined {
  const found: string[] = [];
  const pattern = new RegExp(TOKEN);
  let at = 0;
  while (at < text.length) {
    pattern.lastIndex = at;
    const match = pattern.exec(text);
    if (!match) return TRAILING.test(text.slice(at)) ? found : undefined;
    found.push(match[1] ?? '');
    at = pattern.lastIndex;
  }
  return found;
}

const finite = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

const range =
  (min: number, max: number): Check =>
  (value) =>
    finite(value) && value >= min && value <= max;

const oneOf =
  (list: readonly string[]): Check =>
  (value) =>
    typeof value === 'string' && list.includes(value);

const numeric = (list: readonly string[]) =>
  list.every((token) => {
    const value = Number(token);
    return Number.isFinite(value) && Math.abs(value) <= LIMITS.decorationCoord;
  });

const textOf = (value: unknown, max: number) =>
  typeof value === 'string' && value.length <= max ? value : undefined;

const arcFlagsHold = (numbers: readonly string[]) =>
  numbers.every(
    (token, index) => !ARC_FLAGS.includes(index % ARC_SIZE) || token === '0' || token === '1',
  );

function commandHolds(command: string, numbers: readonly string[]) {
  const arity = PATH_ARITY.get(command.toLowerCase());
  if (arity === undefined) return false;
  if (arity === 0) return numbers.length === 0;
  if (numbers.length === 0 || numbers.length % arity !== 0 || !numeric(numbers)) return false;
  return command.toLowerCase() !== 'a' || arcFlagsHold(numbers);
}

function pathHolds(value: unknown) {
  const text = textOf(value, LIMITS.decorationPath);
  const list = text === undefined ? undefined : tokens(text);
  if (!list || list.length === 0) return false;
  const groups: { command: string; numbers: string[] }[] = [];
  for (const token of list) {
    if (LETTER.test(token)) groups.push({ command: token, numbers: [] });
    else if (groups.length === 0) return false;
    else groups.at(-1)?.numbers.push(token);
  }
  return (
    groups[0]?.command.toLowerCase() === 'm' &&
    groups.every((group) => commandHolds(group.command, group.numbers))
  );
}

function pointsHold(value: unknown) {
  const text = textOf(value, LIMITS.decorationPath);
  const list = text === undefined ? undefined : tokens(text);
  return (
    list !== undefined &&
    list.length >= MIN_POINT_NUMBERS &&
    list.length % 2 === 0 &&
    list.length <= LIMITS.decorationNumbers &&
    !list.some((token) => LETTER.test(token)) &&
    numeric(list)
  );
}

function viewBoxHolds(value: unknown) {
  const text = textOf(value, MAX_TRANSFORM_LENGTH);
  const list = text === undefined ? undefined : tokens(text);
  return (
    list?.length === VIEW_BOX_NUMBERS &&
    !list.some((token) => LETTER.test(token)) &&
    numeric(list) &&
    Number(list[2]) > 0 &&
    Number(list[3]) > 0
  );
}

function termHolds(name: string, argumentsText: string) {
  const counts = TRANSFORM_ARGUMENTS.get(name);
  const list = tokens(argumentsText);
  if (!counts || !list || list.some((token) => LETTER.test(token))) return false;
  if (!counts.includes(list.length) || !numeric(list)) return false;
  return !name.startsWith('skew') || list.every((token) => Math.abs(Number(token)) <= MAX_SKEW);
}

function skipSpaces(text: string, from: number) {
  let at = from;
  while (text.charAt(at) === ' ') at += 1;
  return at;
}

function transformHolds(value: unknown) {
  const text = textOf(value, MAX_TRANSFORM_LENGTH);
  if (text === undefined) return false;
  let at = 0;
  let count = 0;
  for (;;) {
    at = skipSpaces(text, at);
    if (at >= text.length) break;
    const open = text.indexOf('(', at);
    const close = text.indexOf(')', open);
    const inner = text.slice(open + 1, close);
    if (open < 0 || close < 0 || inner.includes('(')) return false;
    if (!termHolds(text.slice(at, open), inner)) return false;
    count += 1;
    at = close + 1;
  }
  return count > 0 && count <= MAX_TRANSFORMS;
}

const unit = range(0, 1);
const coordinate = range(-LIMITS.decorationCoord, LIMITS.decorationCoord);
const length = range(0, LIMITS.decorationCoord);
const token = oneOf(DECORATION_COLORS);
const reference: Check = (value) => typeof value === 'string' && REFERENCE.test(value);
const paint: Check = (value) => value === 'none' || token(value) || reference(value);
const localId: Check = (value) => typeof value === 'string' && LOCAL_ID.test(value);

const LOOK: Readonly<Record<string, Check>> = {
  fill: paint,
  stroke: paint,
  'fill-opacity': unit,
  'stroke-opacity': unit,
  'stroke-width': range(0, 100),
  'stroke-linecap': oneOf(['butt', 'round', 'square']),
  'stroke-linejoin': oneOf(['miter', 'round', 'bevel']),
  'fill-rule': oneOf(['nonzero', 'evenodd']),
  opacity: unit,
};

const DRAWN: Readonly<Record<string, Check>> = {
  ...LOOK,
  transform: transformHolds,
  'clip-path': reference,
};

const GRADIENT: Readonly<Record<string, Check>> = {
  id: localId,
  gradientUnits: oneOf(['objectBoundingBox', 'userSpaceOnUse']),
  spreadMethod: oneOf(['pad', 'reflect', 'repeat']),
};

const SHAPES = ['path', 'circle', 'ellipse', 'rect', 'line', 'polyline', 'polygon'] as const;

interface Rule {
  attrs: ReadonlyMap<string, Check>;
  required: readonly string[];
  children: readonly DecorationTag[];
}

const rule = (
  attrs: Readonly<Record<string, Check>>,
  required: readonly string[],
  children: readonly DecorationTag[],
): Rule => ({ attrs: new Map(Object.entries(attrs)), required, children });

const RULES: Readonly<Record<DecorationTag, Rule>> = {
  svg: rule(
    {
      ...LOOK,
      viewBox: viewBoxHolds,
      preserveAspectRatio: oneOf(['none', 'xMidYMid meet', 'xMidYMid slice']),
    },
    ['viewBox'],
    ['g', 'defs', ...SHAPES],
  ),
  g: rule(DRAWN, [], ['g', ...SHAPES]),
  path: rule({ ...DRAWN, d: pathHolds }, ['d'], []),
  circle: rule({ ...DRAWN, cx: coordinate, cy: coordinate, r: length }, ['r'], []),
  ellipse: rule(
    { ...DRAWN, cx: coordinate, cy: coordinate, rx: length, ry: length },
    ['rx', 'ry'],
    [],
  ),
  rect: rule(
    {
      ...DRAWN,
      x: coordinate,
      y: coordinate,
      width: length,
      height: length,
      rx: length,
      ry: length,
    },
    ['width', 'height'],
    [],
  ),
  line: rule({ ...DRAWN, x1: coordinate, y1: coordinate, x2: coordinate, y2: coordinate }, [], []),
  polyline: rule({ ...DRAWN, points: pointsHold }, ['points'], []),
  polygon: rule({ ...DRAWN, points: pointsHold }, ['points'], []),
  defs: rule({}, [], ['linearGradient', 'radialGradient', 'clipPath']),
  linearGradient: rule(
    { ...GRADIENT, x1: coordinate, y1: coordinate, x2: coordinate, y2: coordinate },
    ['id'],
    ['stop'],
  ),
  radialGradient: rule(
    { ...GRADIENT, cx: coordinate, cy: coordinate, r: length, fx: coordinate, fy: coordinate },
    ['id'],
    ['stop'],
  ),
  stop: rule({ offset: unit, 'stop-color': token, 'stop-opacity': unit }, ['offset'], []),
  clipPath: rule(
    { id: localId, clipPathUnits: oneOf(['userSpaceOnUse', 'objectBoundingBox']) },
    ['id'],
    [...SHAPES],
  ),
};

export const isDecorationTag = (name: string): name is DecorationTag =>
  DECORATION_TAGS.some((tag) => tag === name);

export const decorationAttributeHolds = (tag: DecorationTag, name: string, value: unknown) =>
  RULES[tag].attrs.get(name)?.(value) === true;

export const decorationCanContain = (parent: DecorationTag, child: string) =>
  RULES[parent].children.some((tag) => tag === child);

export interface DecorationNode {
  tag: DecorationTag;
  attrs: Record<string, string | number>;
  children?: DecorationNode[] | undefined;
}

const attributes = z.record(
  z.string().regex(ATTRIBUTE_NAME),
  z.union([z.string().max(LIMITS.decorationPath), z.number()]),
);

function checkNode(node: DecorationNode, context: z.RefinementCtx) {
  const { attrs: allowed, required, children } = RULES[node.tag];
  const refuse = (path: (string | number)[], message: string) => {
    context.addIssue({ code: 'custom', path, message });
  };
  for (const [name, value] of Object.entries(node.attrs)) {
    const check = allowed.get(name);
    if (!check) refuse(['attrs', name], 'is not an allowed attribute');
    else if (!check(value)) refuse(['attrs', name], 'has an invalid value');
  }
  for (const name of required) {
    if (!Object.hasOwn(node.attrs, name)) refuse(['attrs', name], 'is required');
  }
  node.children?.forEach((child, index) => {
    if (!children.includes(child.tag)) refuse(['children', index, 'tag'], 'is not allowed here');
  });
}

function level(depth: number): z.ZodType<DecorationNode> {
  const shape = { tag: z.enum(DECORATION_TAGS), attrs: attributes };
  const schema =
    depth < LIMITS.decorationDepth - 1
      ? z.strictObject({
          ...shape,
          children: z
            .array(level(depth + 1))
            .max(LIMITS.decorationNodes)
            .optional(),
        })
      : z.strictObject(shape);
  return schema.superRefine(checkNode);
}

const PAINT_ATTRIBUTES = ['fill', 'stroke'] as const;

interface Walked {
  node: DecorationNode;
  clipped: boolean;
}

function walk(node: DecorationNode, clipped: boolean, into: Walked[]) {
  into.push({ node, clipped });
  for (const child of node.children ?? []) walk(child, clipped || node.tag === 'clipPath', into);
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

function checkTree(root: DecorationNode, context: z.RefinementCtx) {
  const refuse: Refuse = (message) => {
    context.addIssue({ code: 'custom', message });
  };
  if (root.tag !== 'svg') refuse('must start with svg');
  const nodes: Walked[] = [];
  walk(root, false, nodes);
  if (nodes.length > LIMITS.decorationNodes) refuse('has too many elements');
  checkReferences(nodes, idOwners(nodes, refuse), refuse);
}

export const decorationArt = level(0).superRefine(checkTree);

export const decoration = z
  .strictObject({
    id,
    anchor: z.enum(DECORATION_ANCHORS),
    size: z.int().min(LIMITS.decorationSizeMin).max(LIMITS.decorationSize),
    rotation: z.int().min(-LIMITS.decorationRotation).max(LIMITS.decorationRotation),
    opacity: z.int().min(LIMITS.decorationOpacityMin).max(100),
    art: decorationArt,
  })
  .refine((entry) => jsonBytes(entry) <= LIMITS.decorationBytes, 'is too large')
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
  decorationsOf(sections).reduce((total, entry) => total + jsonBytes(entry), 0);

export const decorationIdsHold = (sections: readonly Decorated[]) =>
  uniqueIds(decorationsOf(sections));
