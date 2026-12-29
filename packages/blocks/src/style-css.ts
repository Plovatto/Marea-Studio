import {
  isContinuous,
  LIMITS,
  readSectionStyle,
  remember,
  STYLE_TARGETS,
} from '@marea/schema/values';
import type { ElementStyle, SectionStyle, Site, StyleFill, StyleTarget } from '@marea/schema';
import { gradientEnd, onColor, sectionPalette } from './colors.ts';
import {
  defaultCards,
  fadeLevels,
  settle,
  veilOf,
  type Look,
  type Pair,
  type Settled,
  type Veil,
} from './style-grounds.ts';
import {
  CARD_BUTTONS,
  coversSection,
  holdsButtons,
  matchedElements,
  SCRIPTED_CARDS,
} from './style-match.ts';
import { hexOf, middleOf, mixRgb, rgbOf, spread, toneOf, type Rgb } from './style-tone.ts';
import { paletteVariables } from './theme.ts';
import type { Section } from './types.ts';

export interface StyleBudget {
  glass: number;
}

export const newStyleBudget = (): StyleBudget => ({ glass: LIMITS.glassElements });

const SCOPE_WEIGHT = 3;

export function scopeOf(id: string) {
  const attribute = `[id="${id}"]`;
  return `.mb-section${attribute.repeat(SCOPE_WEIGHT)}`;
}

const PART: Readonly<Record<StyleTarget, string>> = {
  section: '',
  background: '::after',
  card: ' .mb-card',
  button: ' .mb-button',
  title: ' .mb-title',
  image: ' :is(.mb-visual, .mb-testimonial-photo, .mb-compare-img)',
};

const OVERLAY = [
  'content: ""',
  'position: absolute',
  'inset: 0',
  'z-index: 1',
  'pointer-events: none',
];

const PILL = 9999;
const FULL = 100;
const BACKDROP = ['backdrop-filter', '-webkit-backdrop-filter'];
const SUPPORTS_BACKDROP = '(backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))';
const FORBIDDEN = /url\(|image-set|@import|expression|position:\s*(?:fixed|sticky)/i;
const RULE_ALLOWED = /^[\w\s.,%#()+\-:;{}[\]="!@/]+$/;

const px = (value: number) => `${String(value)}px`;
const pct = (value: number) => `${String(value)}%`;
const fraction = (value: number) => String(value / FULL);

const stopList = (stops: readonly { color: string; position: number }[]) =>
  stops.map((stop) => `${stop.color} ${pct(stop.position)}`).join(', ');

function layerOf(fill: StyleFill) {
  if (fill.type === 'solid') return `linear-gradient(${fill.color}, ${fill.color})`;
  if (fill.type === 'linear') {
    return `linear-gradient(${String(fill.angle)}deg, ${stopList(fill.stops)})`;
  }
  const at = `at ${pct(fill.x)} ${pct(fill.y)}`;
  if (fill.type === 'radial') {
    return `radial-gradient(${fill.shape} ${at}, ${stopList(fill.stops)})`;
  }
  return `conic-gradient(from ${String(fill.angle)}deg ${at}, ${stopList(fill.stops)})`;
}

const cornerOf = (value: number | 'pill') => (value === 'pill' ? px(PILL) : px(value));

const CORNERS = [
  ['topLeft', 'border-top-left-radius'],
  ['topRight', 'border-top-right-radius'],
  ['bottomRight', 'border-bottom-right-radius'],
  ['bottomLeft', 'border-bottom-left-radius'],
] as const;

function filterOf(filter: NonNullable<ElementStyle['filter']>) {
  return [
    filter.blur !== undefined && `blur(${px(filter.blur)})`,
    filter.brightness !== undefined && `brightness(${pct(filter.brightness)})`,
    filter.contrast !== undefined && `contrast(${pct(filter.contrast)})`,
    filter.saturate !== undefined && `saturate(${pct(filter.saturate)})`,
    filter.grayscale !== undefined && `grayscale(${pct(filter.grayscale)})`,
  ]
    .filter((part) => part !== false)
    .join(' ');
}

function transformOf(transform: NonNullable<ElementStyle['transform']>) {
  const { translateX, translateY, rotate, scale } = transform;
  return [
    (translateX !== undefined || translateY !== undefined) &&
      `translate(${px(translateX ?? 0)}, ${px(translateY ?? 0)})`,
    rotate !== undefined && `rotate(${String(rotate)}deg)`,
    scale !== undefined && `scale(${fraction(scale)})`,
  ]
    .filter((part) => part !== false)
    .join(' ');
}

function shadowOf(shadow: NonNullable<ElementStyle['shadows']>[number]) {
  const lengths = [shadow.x, shadow.y, shadow.blur, shadow.spread].map(px).join(' ');
  return `${shadow.inset ? 'inset ' : ''}${lengths} ${shadow.color}`;
}

function animationOf(animation: NonNullable<ElementStyle['animation']>) {
  const name = `mb-style-${animation.preset.replaceAll('_', '-')}`;
  const duration = `${String(animation.duration)}ms`;
  return isContinuous(animation.preset)
    ? `${name} ${duration} ease-in-out infinite`
    : `${name} ${duration} ease-out both`;
}

interface Flow {
  grounds: Rgb[];
  look: Look;
}

interface Context {
  scope: string;
  section: Section;
  pageBg: Rgb;
  accent: string;
  budget: StyleBudget;
  cardGrounds: readonly Rgb[];
  cardButtons: boolean;
  cardLook: string;
  buttons: readonly Pair[];
  cards: readonly Pair[];
  cardPainted: boolean;
}

interface DrawnInk {
  ink: string;
  grounds: readonly string[];
}

export interface CustomInks {
  cardFills: readonly string[];
  button: readonly DrawnInk[];
  card: readonly DrawnInk[];
}

const NO_CUSTOM: CustomInks = { cardFills: [], button: [], card: [] };

function defaultButtons(theme: Site['theme']): Pair[] {
  const ink = rgbOf(onColor(theme.accent));
  const end = gradientEnd(theme.accent, theme.accent2, onColor(theme.accent));
  return [
    { ink, own: rgbOf(theme.accent) },
    { ink, own: rgbOf(end) },
  ];
}

const pairsOf = (drawn: readonly DrawnInk[]): Pair[] =>
  drawn.flatMap(({ ink, grounds }) =>
    grounds.map((ground) => ({ ink: rgbOf(ink), own: rgbOf(ground) })),
  );

interface State {
  flow: Flow;
  card: Flow | undefined;
  sectionVeils: Veil[];
  cardVeils: Veil[];
  sectionFade: number | undefined;
}

interface Output {
  rules: string[];
  settled: Settled | undefined;
  painted: boolean;
}

type Mark = (declarations: readonly string[]) => string[];

const bang: Mark = (declarations) => declarations.map((declaration) => `${declaration} !important`);

const keep: Mark = (declarations) => [...declarations];

const inkOf = (look: Look) =>
  Object.entries(paletteVariables(look))
    .filter(([name]) => name === 'color' || name.startsWith('--'))
    .map(([name, value]) => `${name}: ${String(value)}`);

const NARROW = '(max-width: 640px)';
const MIDSIZE = '(max-width: 1400px)';
const LIMPO_CORNER = 12;

type Transform = NonNullable<ElementStyle['transform']>;

function midsize(transform: Transform): Transform {
  return {
    ...(transform.rotate !== undefined && { rotate: transform.rotate }),
    ...(transform.scale !== undefined && { scale: Math.min(transform.scale, FULL) }),
    ...(transform.translateY !== undefined && { translateY: transform.translateY }),
  };
}

function narrowRules(
  selector: string,
  target: StyleTarget,
  style: ElementStyle,
  scripted: boolean,
) {
  const { transform } = style;
  if (!transform || scripted) return [];
  const scale = Math.min(transform.scale ?? FULL, FULL);
  const shrink = scale < FULL ? `transform: scale(${fraction(scale)})` : 'transform: none';
  const rules = [`@container ${NARROW} { ${selector} { ${shrink} } }`];
  if (target === 'image') return rules;
  const calmer = transformOf(midsize(transform));
  if (calmer === transformOf(transform)) return rules;
  const calm = calmer === '' ? 'none' : calmer;
  return [`@container ${MIDSIZE} { ${selector} { transform: ${calm} } }`, ...rules];
}

function cornersOf(style: ElementStyle, reach: number) {
  return CORNERS.flatMap(([key, property]) => {
    const value = style.radius?.[key];
    if (value === undefined) return [];
    return [`${property}: ${cornerOf(value === 'pill' ? value : Math.min(value, reach))}`];
  });
}

function boxDeclarations(style: ElementStyle, scripted: boolean, reach: number) {
  const declarations: string[] = [];
  if (style.border) {
    const { width, style: line, color } = style.border;
    declarations.push(`border: ${px(width)} ${line} ${color}`);
  }
  declarations.push(...cornersOf(style, reach));
  if (style.shadows && style.shadows.length > 0) {
    declarations.push(`box-shadow: ${style.shadows.map(shadowOf).join(', ')}`);
  }
  const filter = style.filter && filterOf(style.filter);
  if (filter) declarations.push(`filter: ${filter}`);
  const transform = !scripted && style.transform && transformOf(style.transform);
  if (transform) declarations.push(`transform: ${transform}`);
  if (style.blend) declarations.push(`mix-blend-mode: ${style.blend}`);
  return declarations;
}

function glassRules(selector: string, style: ElementStyle, settled: Settled, mark: Mark) {
  const { glass } = style;
  if (!glass || !settled.glass) return [];
  const backdrop = BACKDROP.map(
    (name) => `${name}: blur(${px(glass.blur)}) saturate(${pct(glass.saturation)})`,
  );
  const tint = `background-color: color-mix(in srgb, ${glass.tint} ${pct(settled.glass.opacity)}, transparent)`;
  const plain = [
    ...BACKDROP.map((name) => `${name}: none`),
    `background-color: ${settled.glass.solid}`,
  ];
  return [
    `@supports (${SUPPORTS_BACKDROP}) { ${selector} { ${mark([...backdrop, tint]).join('; ')} } }`,
    `@media (prefers-reduced-transparency: reduce) { ${selector} { ${mark(plain).join('; ')} } }`,
  ];
}

function motionRules(selector: string, scope: string, target: StyleTarget, style: ElementStyle) {
  const { animation } = style;
  if (!animation || (animation.preset === 'shimmer' && style.filter)) return [];
  const waiting = `${scope}[data-reveal="wait"]${PART[target]}`;
  const run = `animation: ${animationOf(animation)}`;
  return [
    `@media (prefers-reduced-motion: no-preference) { ${selector} { ${run} } ${waiting} { animation-play-state: paused } }`,
  ];
}

function unseen(style: ElementStyle, under: readonly Rgb[], flow: Flow): Settled {
  const { glass } = style;
  const tint = glass ? toneOf(glass.tint).rgb : undefined;
  const tinted =
    glass && tint ? under.map((ground) => mixRgb(ground, tint, glass.opacity / FULL)) : [];
  return {
    fills: [...(style.background ?? [])],
    glass: glass ? { opacity: glass.opacity, solid: hexOf(middleOf(tinted)) } : undefined,
    fade: style.opacity,
    grounds: [...under],
    look: flow.look,
    exact: true,
  };
}

interface Beneath {
  below: Rgb[];
  plain: Rgb[];
  back: Rgb[];
  veils: Veil[];
}

function beneath(target: StyleTarget, state: State, context: Context): Beneath {
  const { flow } = state;
  if (target === 'section') {
    return { below: [context.pageBg], plain: flow.grounds, back: [context.pageBg], veils: [] };
  }
  if (target === 'button' && context.cardButtons) {
    const own = state.card?.grounds ?? [...defaultCards(flow.look), ...context.cardGrounds];
    const both = spread([...flow.grounds, ...own], KEPT_GROUNDS);
    const veils = [...state.cardVeils, ...state.sectionVeils];
    return { below: both, plain: both, back: both, veils };
  }
  return {
    below: flow.grounds,
    plain: flow.grounds,
    back: flow.grounds,
    veils: state.sectionVeils,
  };
}

function claimGlass(target: StyleTarget, style: ElementStyle, context: Context) {
  const { section, budget } = context;
  const covered = target === 'section' && coversSection(section);
  const wanted = covered ? undefined : style.glass;
  const weight = matchedElements(section, target);
  if (!wanted || budget.glass < weight) return { glass: undefined, covered };
  budget.glass -= weight;
  return { glass: wanted, covered };
}

function paintDeclarations(settled: Settled, style: ElementStyle) {
  const paint = [
    `background-image: ${settled.fills.length > 0 ? settled.fills.map(layerOf).join(', ') : 'none'}`,
    `background-color: ${settled.glass?.solid ?? 'transparent'}`,
  ];
  if (settled.fills.length > 0 && style.animation?.preset === 'gradient_shift') {
    paint.push('background-size: 200% 200%');
  }
  return paint;
}

function inkDeclarations(target: StyleTarget, settled: Settled | undefined) {
  if (!settled) return [];
  if (target === 'card') return inkOf(settled.look);
  return target === 'title' || target === 'button' ? [`color: ${settled.look.fg}`] : [];
}

function pairsHeld(target: StyleTarget, paints: boolean, context: Context): readonly Pair[] {
  const { section, buttons, cards, cardButtons, cardPainted } = context;
  if (target === 'section') {
    return [...(holdsButtons(section) ? buttons : []), ...(cardPainted ? [] : cards)];
  }
  if (target === 'card') return [...(cardButtons ? buttons : []), ...(paints ? [] : cards)];
  return target === 'button' && !paints ? buttons : [];
}

function plainCardsHeld(target: StyleTarget, paints: boolean, context: Context) {
  if (context.cards.length > 0) return false;
  if (target === 'section') return !context.cardPainted;
  return target === 'card' && !paints;
}

function decide(
  target: StyleTarget,
  drawn: ElementStyle,
  state: State,
  context: Context,
  paints: boolean,
): Settled {
  const place = beneath(target, state, context);
  const under = paints ? place.below : place.plain;
  if (target === 'image') return unseen(drawn, under, state.flow);
  return settle({
    under,
    back: place.back,
    look: paints ? undefined : state.flow.look,
    pairs: pairsHeld(target, paints, context),
    plainCards: plainCardsHeld(target, paints, context),
    fills: drawn.background ?? [],
    glass: drawn.glass,
    fade: drawn.opacity,
    veils: place.veils,
    accent: context.accent,
    mode: target === 'background' ? 'paint' : 'content',
  });
}

const needsSettling = (target: StyleTarget, drawn: ElementStyle) =>
  drawn.background !== undefined ||
  drawn.glass !== undefined ||
  (target !== 'background' && drawn.opacity !== undefined && drawn.opacity < FULL);

interface Drawn {
  style: ElementStyle;
  glass: ElementStyle['glass'];
  scripted: boolean;
  reach: number;
  painted: Settled | undefined;
  settled: Settled | undefined;
}

function declarationsOf(target: StyleTarget, drawn: Drawn) {
  const { style, glass, scripted, reach, painted, settled } = drawn;
  const declarations: string[] = target === 'background' ? [...OVERLAY] : [];
  if (settled?.glass && glass?.highlight) {
    declarations.push('border: 1px solid rgba(255, 255, 255, 0.3)');
  }
  declarations.push(...boxDeclarations(style, scripted, reach));
  const shown = settled ? settled.fade : style.opacity;
  if (shown !== undefined && shown < FULL) declarations.push(`opacity: ${fraction(shown)}`);
  declarations.push(...inkDeclarations(target, painted));
  return declarations;
}

function compileTarget(
  target: StyleTarget,
  style: ElementStyle,
  context: Context,
  state: State,
): Output {
  const mark = target === 'section' ? bang : keep;
  const selector = `${context.scope}${PART[target]}`;
  const { glass, covered } = claimGlass(target, style, context);
  const layers = covered ? [] : (style.background ?? []);
  const scripted = target === 'card' && SCRIPTED_CARDS.has(context.section.type);
  const bare =
    target === 'card' &&
    !scripted &&
    (context.section.variant === 'limpo' || context.cardLook === 'limpo');
  const reach = bare ? LIMPO_CORNER : Number.POSITIVE_INFINITY;
  const drawn: ElementStyle = {
    ...style,
    opacity: scripted ? undefined : style.opacity,
    glass,
    background: layers.length > 0 ? layers : undefined,
  };
  const paints = layers.length > 0 || glass !== undefined;
  const settled = needsSettling(target, drawn)
    ? decide(target, drawn, state, context, paints)
    : undefined;
  const painted = paints ? settled : undefined;
  const all = [
    ...declarationsOf(target, { style: drawn, glass, scripted, reach, painted, settled }),
    ...(painted ? mark(paintDeclarations(painted, style)) : []),
  ];
  const rules = all.length > 0 ? [`${selector} { ${all.join('; ')} }`] : [];
  if (painted) rules.push(...glassRules(selector, drawn, painted, mark));
  rules.push(...narrowRules(selector, target, style, scripted));
  rules.push(...motionRules(selector, context.scope, target, style));
  return { rules, settled, painted: painted !== undefined };
}

export const isSafeRule = (rule: string) => RULE_ALLOWED.test(rule) && !FORBIDDEN.test(rule);

function follow(state: State, target: StyleTarget, output: Output, context: Context): State {
  const { settled } = output;
  if (!settled || target === 'image') return state;
  const fading = settled.fade !== undefined && settled.fade < FULL;
  if (target === 'card') {
    const own =
      fading && settled.fade !== undefined ? [veilOf(settled.fade, state.flow.grounds)] : [];
    const card = output.painted ? { grounds: settled.grounds, look: settled.look } : undefined;
    return { ...state, card, cardVeils: own };
  }
  if (target !== 'section' && target !== 'background') return state;
  const flow = output.painted ? { grounds: settled.grounds, look: settled.look } : state.flow;
  if (target === 'background') return { ...state, flow };
  const veils =
    fading && settled.fade !== undefined ? [veilOf(settled.fade, [context.pageBg])] : [];
  return { ...state, flow, sectionVeils: veils, sectionFade: settled.fade };
}

export interface StyledSection {
  rules: string[];
  look: Look | undefined;
  glass: number;
}

interface Floors {
  section?: number | undefined;
  card?: number | undefined;
}

interface Walked extends StyledSection {
  exact: boolean;
  sectionFade: number | undefined;
  cardFade: number | undefined;
}

const KEPT_GROUNDS = 48;

const floored = (style: ElementStyle, floor: number | undefined): ElementStyle =>
  floor === undefined || style.opacity === undefined
    ? style
    : { ...style, opacity: Math.max(style.opacity, floor) };

const floorOf = (target: StyleTarget, floors: Floors) => {
  if (target === 'section') return floors.section;
  return target === 'card' ? floors.card : undefined;
};

function walkTargets(
  section: Section,
  parsed: SectionStyle,
  theme: Site['theme'],
  custom: CustomInks,
  glass: number,
  floors: Floors,
): Walked {
  const palette = sectionPalette(section.background, theme.pageBg, theme.accent);
  const context: Context = {
    scope: scopeOf(section.id),
    section,
    pageBg: rgbOf(theme.pageBg),
    accent: theme.accent,
    budget: { glass },
    cardGrounds: custom.cardFills.map(rgbOf),
    cardButtons: CARD_BUTTONS.has(section.type),
    cardLook: theme.card,
    buttons: custom.button.length > 0 ? pairsOf(custom.button) : defaultButtons(theme),
    cards: pairsOf(custom.card),
    cardPainted: parsed.card?.background !== undefined || parsed.card?.glass !== undefined,
  };
  let state: State = {
    flow: { grounds: palette.stops.map(rgbOf), look: palette },
    card: undefined,
    sectionVeils: [],
    cardVeils: [],
    sectionFade: undefined,
  };
  const rules: string[] = [];
  let exact = true;
  let restyled = false;
  let cardFade: number | undefined;
  for (const target of STYLE_TARGETS) {
    const element = parsed[target];
    if (element === undefined) continue;
    const output = compileTarget(target, floored(element, floorOf(target, floors)), context, state);
    rules.push(...output.rules);
    if (output.settled && !output.settled.exact) exact = false;
    if (output.painted && (target === 'section' || target === 'background')) restyled = true;
    if (target === 'card') cardFade = output.settled?.fade;
    state = follow(state, target, output, context);
  }
  const look = restyled
    ? { ...state.flow.look, stops: spread(state.flow.grounds, KEPT_GROUNDS).map(hexOf) }
    : undefined;
  if (look) rules.push(`${context.scope} { ${bang(inkOf(look)).join('; ')} }`);
  return {
    rules: rules.filter(isSafeRule),
    look,
    glass: glass - context.budget.glass,
    exact,
    sectionFade: state.sectionFade,
    cardFade,
  };
}

function raise(run: (fade: number) => Walked, first: Walked, current: number | undefined): Walked {
  if (first.exact || current === undefined || current >= FULL) return first;
  const levels = fadeLevels(current).slice(1);
  let low = 0;
  let high = levels.length - 1;
  let found: Walked | undefined;
  let last = first;
  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    const result = run(levels[middle] ?? FULL);
    last = result;
    if (result.exact) {
      found = result;
      high = middle - 1;
    } else {
      low = middle + 1;
    }
  }
  return found ?? last;
}

const compiled = new Map<string, StyledSection>();

function withoutFreeFade(section: Section, style: SectionStyle): SectionStyle {
  if (section.free.length === 0 || style.section?.opacity === undefined) return style;
  return { ...style, section: { ...style.section, opacity: undefined } };
}

const sectionKeys = new WeakMap<Section, string>();

function sectionKey(section: Section) {
  const known = sectionKeys.get(section);
  if (known !== undefined) return known;
  const built = JSON.stringify([
    section.id,
    section.type,
    section.background,
    section.style,
    section.variant,
    section.free.length,
    [matchedElements(section, 'card'), matchedElements(section, 'button')],
    matchedElements(section, 'image'),
  ]);
  sectionKeys.set(section, built);
  return built;
}

const EMPTY: StyledSection = { rules: [], look: undefined, glass: 0 };

function compileUncached(
  section: Section,
  theme: Site['theme'],
  custom: CustomInks,
  glass: number,
): StyledSection {
  const read = readSectionStyle(section.style);
  if (read === undefined) return EMPTY;
  const style = withoutFreeFade(section, read);
  const run = (floors: Floors) => walkTargets(section, style, theme, custom, glass, floors);
  const first = run({});
  const bySection = raise((fade) => run({ section: fade }), first, first.sectionFade);
  const sectionFloor = bySection === first ? undefined : bySection.sectionFade;
  const byCard = raise(
    (fade) => run({ section: sectionFloor, card: fade }),
    bySection,
    bySection.cardFade,
  );
  return { rules: byCard.rules, look: byCard.look, glass: byCard.glass };
}

export function compileSectionStyle(
  section: Section,
  theme: Site['theme'],
  budget: StyleBudget,
  custom: CustomInks = NO_CUSTOM,
): StyledSection {
  if (section.style === undefined) return EMPTY;
  const key = `${sectionKey(section)}${JSON.stringify([
    theme.card,
    theme.accent2,
    theme.pageBg,
    theme.accent,
    budget.glass,
    custom,
  ])}`;
  const result = remember(compiled, key, () =>
    compileUncached(section, theme, custom, budget.glass),
  );
  budget.glass -= result.glass;
  return result;
}

export interface StyledSite {
  css: Map<string, string>;
  looks: Map<string, Look>;
}

export function compileSiteStyles(
  sections: readonly Section[],
  theme: Site['theme'],
  custom: CustomInks = NO_CUSTOM,
): StyledSite {
  const budget = newStyleBudget();
  const css = new Map<string, string>();
  const looks = new Map<string, Look>();
  for (const section of sections) {
    const { rules, look } = compileSectionStyle(section, theme, budget, custom);
    if (rules.length > 0) css.set(section.id, rules.join('\n'));
    if (look) looks.set(section.id, look);
  }
  return { css, looks };
}
