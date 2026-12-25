import { contrast, sectionSchema, type Site } from '@marea/schema';
import { onColor, sectionPalette } from '../src/colors.ts';
import { compileSectionStyle, newStyleBudget, scopeOf } from '../src/style-css.ts';
import { hexOf, mixRgb, rgbOf, toneOf, type Rgb } from '../src/style-tone.ts';
import type { Section } from '../src/types.ts';
import { CARD_BUTTONS, holdsButtons } from '../src/style-match.ts';

export type Base = Section;

export const FLOOR = 4.5;
export const ROUNDS = 120;
const SAMPLES = 24;

export function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1_664_525 + 1_013_904_223) % 4_294_967_296;
    return state / 4_294_967_296;
  };
}

export type Random = () => number;

export const pick = <T>(random: Random, list: readonly T[]) =>
  list[Math.floor(random() * list.length)] as T;

export const whole = (random: Random, low: number, high: number) =>
  low + Math.floor(random() * (high - low + 1));

function colorOf(random: Random) {
  const channel = () => whole(random, 0, 255);
  if (random() < 0.4) {
    return `#${[channel(), channel(), channel()].map((value) => value.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
  }
  return `rgba(${String(channel())}, ${String(channel())}, ${String(channel())}, ${String(whole(random, 5, 100) / 100)})`;
}

function fillOf(random: Random) {
  const kind = whole(random, 0, 3);
  if (kind === 0) return { type: 'solid', color: colorOf(random) };
  const positions = Array.from({ length: whole(random, 2, 3) }, () => whole(random, 0, 100)).sort(
    (first, second) => first - second,
  );
  const stops = positions.map((position) => ({ color: colorOf(random), position }));
  if (kind === 1) return { type: 'linear', angle: whole(random, 0, 360), stops };
  const at = { x: whole(random, 0, 100), y: whole(random, 0, 100) };
  if (kind === 2) return { type: 'radial', shape: 'circle', ...at, stops };
  return { type: 'conic', angle: whole(random, 0, 360), ...at, stops };
}

function shadowOf(random: Random) {
  const inset = random() < 0.4;
  const reach = inset ? 1 : 8;
  return {
    x: whole(random, -reach, reach),
    y: whole(random, -reach, reach),
    blur: inset ? whole(random, 0, 2) : whole(random, 0, 4),
    spread: inset ? whole(random, -2, 1) : whole(random, -4, 4),
    color: colorOf(random),
    inset,
  };
}

function targetOf(random: Random, floor: number, rounded: boolean) {
  const target: Record<string, unknown> = {};
  if (random() < 0.75) {
    target.background = Array.from({ length: whole(random, 1, 2) }, () => fillOf(random));
  }
  if (random() < 0.5) {
    target.glass = {
      blur: whole(random, 0, 24),
      saturation: whole(random, 50, 200),
      tint: colorOf(random).slice(0, 7).padEnd(7, '0'),
      opacity: whole(random, 15, 90),
      highlight: random() < 0.5,
    };
  }
  if (random() < 0.4) {
    target.shadows = Array.from({ length: whole(random, 1, 2) }, () => shadowOf(random));
  }
  if (rounded && random() < 0.3) target.radius = { topLeft: whole(random, 0, 12), bottomRight: 12 };
  if (random() < 0.4) target.opacity = whole(random, floor, 100);
  return target;
}

const TARGETS = ['section', 'background', 'card', 'button', 'title'] as const;

export function styleOf(random: Random) {
  const style: Record<string, unknown> = {};
  for (const name of TARGETS) {
    if (random() < 0.6)
      style[name] = targetOf(random, name === 'background' ? 10 : 40, name !== 'background');
  }
  const sectionOpacity = (style.section as { opacity?: number } | undefined)?.opacity ?? 100;
  for (const name of ['card', 'button', 'title']) {
    const target = style[name] as { opacity?: number } | undefined;
    if (target?.opacity !== undefined && sectionOpacity * target.opacity < 4000) {
      target.opacity = Math.ceil(4000 / sectionOpacity);
    }
  }
  return style;
}

export const readRule = (rules: readonly string[], section: Base, part: string) =>
  rules.find((rule) => rule.startsWith(`${scopeOf(section.id)}${part} {`));

export const declaration = (rule: string | undefined, property: string) =>
  new RegExp(`[{;] ${property}: ([^;}]*)`)
    .exec(rule ?? '')?.[1]
    ?.replace(' !important', '')
    .trim();

function splitTop(text: string) {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let index = 0; index < text.length; index += 1) {
    const char = text.charAt(index);
    if (char === '(') depth += 1;
    if (char === ')') depth -= 1;
    if (char === ',' && depth === 0) {
      parts.push(text.slice(start, index).trim());
      start = index + 1;
    }
  }
  parts.push(text.slice(start).trim());
  return parts;
}

interface Stop {
  rgb: Rgb;
  alpha: number;
  position: number;
}

function stopsOf(layer: string): Stop[] {
  const inside = layer.slice(layer.indexOf('(') + 1, -1);
  const entries = splitTop(inside).filter(
    (part) => part.startsWith('#') || part.startsWith('rgba('),
  );
  return entries.map((entry, index) => {
    const match = /^(#[0-9A-Fa-f]{6}|rgba\([^)]*\))(?: (\d+(?:\.\d+)?)%)?$/.exec(entry);
    const tone = toneOf(match?.[1] ?? '#000000');
    const position =
      match?.[2] === undefined ? (index / Math.max(1, entries.length - 1)) * 100 : Number(match[2]);
    return { rgb: tone.rgb, alpha: tone.alpha, position };
  });
}

function colorAt(stops: readonly Stop[], at: number) {
  const first = stops[0];
  const last = stops.at(-1);
  if (!first || !last) return undefined;
  if (at <= first.position) return first;
  if (at >= last.position) return last;
  const upper = stops.findIndex((stop) => stop.position >= at);
  const high = stops[upper] ?? last;
  const low = stops[upper - 1] ?? first;
  const weight = (at - low.position) / (high.position - low.position || 1);
  return {
    rgb: mixRgb(low.rgb, high.rgb, weight),
    alpha: low.alpha + (high.alpha - low.alpha) * weight,
  };
}

interface Paint {
  base?: Rgb;
  layers: Stop[][];
  solid: Rgb | undefined;
  tint: { rgb: Rgb; alpha: number } | undefined;
  opacity: number;
}

export function paintOf(rules: readonly string[], section: Base, part: string): Paint | undefined {
  const rule = readRule(rules, section, part);
  if (!rule) return undefined;
  const image = declaration(rule, 'background-image');
  const layers = !image || image === 'none' ? [] : splitTop(image).map(stopsOf);
  const color = declaration(rule, 'background-color');
  const solid = color?.startsWith('#') ? rgbOf(color) : undefined;
  const supports = rules.find(
    (entry) => entry.startsWith('@supports') && entry.includes(`${scopeOf(section.id)}${part} {`),
  );
  const mixed = /color-mix\(in srgb, (#[0-9A-F]{6}) (\d+)%/.exec(supports ?? '');
  const tint = mixed
    ? { rgb: rgbOf(mixed[1] ?? '#000000'), alpha: Number(mixed[2]) / 100 }
    : undefined;
  const opacity = Number(declaration(rule, 'opacity') ?? 1);
  const painted = layers.length > 0 || solid !== undefined || tint !== undefined;
  return painted ? { layers, solid, tint, opacity } : undefined;
}

export function ground(paint: Paint, behind: Rgb, random: Random, glassMode: boolean) {
  let current = paint.base ?? behind;
  if (glassMode && paint.tint) current = mixRgb(current, paint.tint.rgb, paint.tint.alpha);
  else if (paint.solid) current = paint.solid;
  for (const layer of paint.layers.toReversed()) {
    const tone = colorAt(layer, random() * 100);
    if (tone) current = mixRgb(current, tone.rgb, tone.alpha);
  }
  return current;
}

interface Link {
  paint: Paint | undefined;
  veils: boolean;
}

function seen(links: readonly Link[], page: Rgb, ink: Rgb, random: Random, glassMode: boolean) {
  const grounds = [page];
  for (const link of links) {
    const behind = grounds.at(-1) ?? page;
    const own = link.paint ? ground(link.paint, behind, random, glassMode) : behind;
    const overlaid = link.veils || !link.paint ? own : mixRgb(behind, own, link.paint.opacity);
    grounds.push(overlaid);
  }
  let pair = { ink, ground: grounds.at(-1) ?? page };
  for (let index = links.length - 1; index >= 0; index -= 1) {
    const link = links[index];
    if (!link?.veils || !link.paint) continue;
    const back = grounds[index] ?? page;
    pair = {
      ink: mixRgb(back, pair.ink, link.paint.opacity),
      ground: mixRgb(back, pair.ground, link.paint.opacity),
    };
  }
  return contrast(hexOf(pair.ink), hexOf(pair.ground));
}

function veilOnly(rules: readonly string[], section: Base, part: string): Link {
  const opacity = Number(declaration(readRule(rules, section, part), 'opacity') ?? 1);
  const paint = paintOf(rules, section, part);
  if (paint) return { paint, veils: true };
  return opacity < 1
    ? { paint: { layers: [], solid: undefined, tint: undefined, opacity }, veils: true }
    : { paint: undefined, veils: true };
}

export const inkOf = (rules: readonly string[], section: Base, part: string, fallback: string) =>
  rgbOf(declaration(readRule(rules, section, part), 'color') ?? fallback);

const PLAIN_INKS = (palette: ReturnType<typeof sectionPalette>) =>
  [
    ['--mb-fg', palette.fg],
    ['--mb-muted', palette.muted],
    ['--mb-accent-text', palette.accentText],
  ] as const;

function sectionValue(rules: readonly string[], section: Base, property: string, fallback: string) {
  const final = rules.find(
    (rule) => rule.startsWith(`${scopeOf(section.id)} {`) && rule.includes('--mb-fg'),
  );
  return declaration(final, property) ?? fallback;
}

const sectionInk = (rules: readonly string[], section: Base, property: string, fallback: string) =>
  rgbOf(sectionValue(rules, section, property, fallback));

function filled(link: Link, fill: Rgb): Link {
  const opacity = link.paint?.opacity ?? 1;
  return { paint: { layers: [], solid: fill, tint: undefined, opacity }, veils: true };
}

interface Round {
  rules: readonly string[];
  section: Base;
  base: Base;
  palette: ReturnType<typeof sectionPalette>;
  shown: Link[];
  random: Random;
  check: (links: Link[], ink: Rgb, label: string) => void;
}

function checkCard({ rules, section, palette, shown, random, check }: Round) {
  const cardVeil = veilOnly(rules, section, ' .mb-card');
  if (paintOf(rules, section, ' .mb-card')) {
    const cardRule = readRule(rules, section, ' .mb-card');
    for (const property of ['--mb-fg', '--mb-muted', '--mb-accent-text']) {
      const ink = rgbOf(declaration(cardRule, property) ?? palette.fg);
      check([...shown, cardVeil], ink, `card ${property}`);
    }
    return;
  }
  const fill = pick(random, [
    undefined,
    rgbOf(sectionValue(rules, section, '--mb-surface', palette.surface)),
    rgbOf(sectionValue(rules, section, '--mb-tint', palette.tint)),
  ]);
  for (const [property, fallback] of PLAIN_INKS(palette)) {
    const ink = rgbOf(sectionValue(rules, section, property, fallback));
    check([...shown, fill ? filled(cardVeil, fill) : cardVeil], ink, `plain card ${property}`);
  }
}

function checkButton({ rules, section, base, palette, shown, check }: Round, accent: string) {
  const veil = veilOnly(rules, section, ' .mb-button');
  const inCard = CARD_BUTTONS.has(base.type) ? [veilOnly(rules, section, ' .mb-card')] : [];
  if (!paintOf(rules, section, ' .mb-button')) {
    if (holdsButtons(base)) {
      check(
        [...shown, ...inCard, filled(veil, rgbOf(accent))],
        rgbOf(onColor(accent)),
        'plain button',
      );
    }
    return;
  }
  const ink = inkOf(rules, section, ' .mb-button', palette.fg);
  check([...shown, veil], ink, 'button on section');
  if (inCard.length > 0) check([...shown, ...inCard, veil], ink, 'button in card');
}

export function failures(base: Base, style: object, theme: Site['theme'], random: Random) {
  const section = sectionSchema.parse({ ...base, style });
  const rules = compileSectionStyle(section, theme, newStyleBudget()).rules;
  const page = rgbOf(theme.pageBg);
  const palette = sectionPalette(section.background, theme.pageBg, theme.accent);
  const frame = veilOnly(rules, section, '');
  const overlay: Link = { paint: paintOf(rules, section, '::after'), veils: false };
  const defaults: Rgb[] = palette.stops.map(rgbOf);
  const found: string[] = [];
  for (let round = 0; round < SAMPLES; round += 1) {
    const glassMode = random() < 0.5;
    const own: Link =
      frame.paint?.layers.length || frame.paint?.solid || frame.paint?.tint
        ? frame
        : {
            paint: {
              ...(frame.paint ?? { layers: [], solid: undefined, tint: undefined, opacity: 1 }),
              base: pick(random, defaults),
            },
            veils: true,
          };
    const shown = [own, overlay];
    const check = (links: Link[], ink: Rgb, label: string) => {
      const ratio = seen(links, page, ink, random, glassMode);
      if (ratio < FLOOR) found.push(`${label}: ${ratio.toFixed(2)}`);
    };
    const title = paintOf(rules, section, ' .mb-title');
    const titleInk = title
      ? inkOf(rules, section, ' .mb-title', palette.fg)
      : sectionInk(rules, section, 'color', palette.fg);
    check([...shown, veilOnly(rules, section, ' .mb-title')], titleInk, 'title');
    const probe: Round = { rules, section, base, palette, shown, random, check };
    checkCard(probe);
    checkButton(probe, theme.accent);
  }
  return found;
}
