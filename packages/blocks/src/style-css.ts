import {
  isContinuous,
  LIMITS,
  sectionStyleSchema,
  STYLE_TARGETS,
  type ElementStyle,
  type Site,
  type StyleFill,
  type StyleTarget,
} from '@marea/schema';
import { middleGround, mix, sectionPalette } from './colors.ts';
import { settle, type Look, type Settled } from './style-grounds.ts';
import { matchedElements, SCRIPTED_CARDS } from './style-match.ts';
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
const COVERED: ReadonlySet<string> = new Set(['imagem', 'mare']);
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
  grounds: readonly string[];
  look: Look;
}

interface Context {
  scope: string;
  section: Section;
  pageBg: string;
  accent: string;
  budget: StyleBudget;
}

interface Output {
  rules: string[];
  settled: Settled | undefined;
}

type Mark = (declarations: readonly string[]) => string[];

const bang: Mark = (declarations) => declarations.map((declaration) => `${declaration} !important`);

const keep: Mark = (declarations) => [...declarations];

const inkOf = (look: Look) =>
  Object.entries(paletteVariables(look))
    .filter(([name]) => name === 'color' || name.startsWith('--'))
    .map(([name, value]) => `${name}: ${String(value)}`);

function boxDeclarations(style: ElementStyle, scripted: boolean) {
  const declarations: string[] = [];
  if (style.border) {
    const { width, style: line, color } = style.border;
    declarations.push(`border: ${px(width)} ${line} ${color}`);
  }
  for (const [key, property] of CORNERS) {
    const value = style.radius?.[key];
    if (value !== undefined) declarations.push(`${property}: ${cornerOf(value)}`);
  }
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

function unseen(style: ElementStyle, under: readonly string[], flow: Flow): Settled {
  const tint = style.glass
    ? under.map((ground) =>
        mix(ground, style.glass?.tint ?? ground, (style.glass?.opacity ?? 0) / FULL),
      )
    : [];
  return {
    fills: [...(style.background ?? [])],
    glass: style.glass ? { opacity: style.glass.opacity, solid: middleGround(tint) } : undefined,
    fade: style.opacity,
    grounds: [...under],
    look: flow.look,
  };
}

function decide(
  target: StyleTarget,
  drawn: ElementStyle,
  under: readonly string[],
  flow: Flow,
  context: Context,
  fade: number | undefined,
) {
  if (target === 'image') return unseen(drawn, under, flow);
  return settle({
    under,
    fills: drawn.background ?? [],
    glass: drawn.glass,
    fade,
    accent: context.accent,
    mode: target === 'background' ? 'paint' : 'content',
  });
}

function claimGlass(target: StyleTarget, style: ElementStyle, context: Context) {
  const { section, budget } = context;
  const covered = target === 'section' && COVERED.has(section.background.type);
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

function compileTarget(
  target: StyleTarget,
  style: ElementStyle,
  context: Context,
  flow: Flow,
  under: readonly string[],
): Output {
  const mark = target === 'section' ? bang : keep;
  const selector = `${context.scope}${PART[target]}`;
  const { glass, covered } = claimGlass(target, style, context);
  const layers = covered ? [] : (style.background ?? []);
  const scripted = target === 'card' && SCRIPTED_CARDS.has(context.section.type);
  const fade = scripted ? undefined : style.opacity;
  const drawn: ElementStyle = {
    ...style,
    glass,
    background: layers.length > 0 ? layers : undefined,
  };
  const settled =
    layers.length > 0 || glass ? decide(target, drawn, under, flow, context, fade) : undefined;
  const declarations: string[] = target === 'background' ? [...OVERLAY] : [];
  if (settled?.glass && glass?.highlight) {
    declarations.push('border: 1px solid rgba(255, 255, 255, 0.3)');
  }
  declarations.push(...boxDeclarations(style, scripted));
  const shown = settled ? settled.fade : fade;
  if (shown !== undefined && shown < FULL) declarations.push(`opacity: ${fraction(shown)}`);
  declarations.push(...inkDeclarations(target, settled));
  const paint = settled ? mark(paintDeclarations(settled, style)) : [];
  const all = [...declarations, ...paint];
  const rules = all.length > 0 ? [`${selector} { ${all.join('; ')} }`] : [];
  if (settled) rules.push(...glassRules(selector, drawn, settled, mark));
  rules.push(...motionRules(selector, context.scope, target, style));
  return { rules, settled };
}

export const isSafeRule = (rule: string) => RULE_ALLOWED.test(rule) && !FORBIDDEN.test(rule);

interface Walk {
  flow: Flow;
  cardFlow: Flow | undefined;
  sectionLook: Look | undefined;
}

function follow(walk: Walk, target: StyleTarget, settled: Settled | undefined): Walk {
  if (!settled || target === 'image') return walk;
  const next = { grounds: settled.grounds, look: settled.look };
  if (target === 'card') return { ...walk, cardFlow: next };
  if (target === 'section' || target === 'background') {
    return { ...walk, flow: next, sectionLook: settled.look };
  }
  return walk;
}

export function compileSectionStyle(
  section: Section,
  theme: Site['theme'],
  budget: StyleBudget,
): string[] {
  const parsed = sectionStyleSchema.safeParse(section.style);
  if (section.style === undefined || !parsed.success) return [];
  const palette = sectionPalette(section.background, theme.pageBg, theme.accent);
  const context: Context = {
    scope: scopeOf(section.id),
    section,
    pageBg: theme.pageBg,
    accent: theme.accent,
    budget,
  };
  let walk: Walk = {
    flow: { grounds: palette.stops, look: palette },
    cardFlow: undefined,
    sectionLook: undefined,
  };
  const rules: string[] = [];
  for (const target of STYLE_TARGETS) {
    const element = parsed.data[target];
    if (element === undefined) continue;
    const behindButton =
      target === 'button' && section.type === 'pricing' ? walk.cardFlow : undefined;
    const from = behindButton ?? walk.flow;
    const under = target === 'section' ? [theme.pageBg] : from.grounds;
    const output = compileTarget(target, element, context, from, under);
    rules.push(...output.rules);
    walk = follow(walk, target, output.settled);
  }
  if (walk.sectionLook)
    rules.push(`${context.scope} { ${bang(inkOf(walk.sectionLook)).join('; ')} }`);
  return rules.filter(isSafeRule);
}

export function compileSiteStyles(sections: readonly Section[], theme: Site['theme']) {
  const budget = newStyleBudget();
  const css = new Map<string, string>();
  for (const section of sections) {
    const rules = compileSectionStyle(section, theme, budget);
    if (rules.length > 0) css.set(section.id, rules.join('\n'));
  }
  return css;
}
