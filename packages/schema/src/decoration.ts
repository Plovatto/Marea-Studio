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
const TOKEN = new RegExp(String.raw`[ \t\n\r\f,]*(${NUMBER}|[A-Za-z])`, 'y');
const TRAILING = /^[ \t\n\r\f,]*$/;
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
  let at = 0;
  while (at < text.length) {
    TOKEN.lastIndex = at;
    const match = TOKEN.exec(text);
    if (!match) return TRAILING.test(text.slice(at)) ? found : undefined;
    found.push(match[1] ?? '');
    at = TOKEN.lastIndex;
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

function aspectHolds(width: number, height: number) {
  if (width <= 0 || height <= 0) return false;
  const ratio = width / height;
  return ratio >= 1 / LIMITS.decorationAspect && ratio <= LIMITS.decorationAspect;
}

function viewBoxHolds(value: unknown) {
  const text = textOf(value, MAX_TRANSFORM_LENGTH);
  const list = text === undefined ? undefined : tokens(text);
  return (
    list?.length === VIEW_BOX_NUMBERS &&
    !list.some((token) => LETTER.test(token)) &&
    numeric(list) &&
    aspectHolds(Number(list[2]), Number(list[3]))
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
