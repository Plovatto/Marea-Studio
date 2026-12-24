import {
  glassWeight,
  isContinuous,
  LIMITS,
  sectionStyleSchema,
  STYLE_TARGETS,
  type ElementStyle,
  type Site,
  type StyleFill,
  type StyleTarget,
} from '@marea/schema';
import { sectionPalette } from './colors.ts';
import { inkOver, middle, over, resolveGlass, sameInk, type Ink } from './style-grounds.ts';
import type { Section } from './types.ts';

export interface StyleBudget {
  glass: number;
}

export function scopeOf(id: string) {
  const attribute = `[id="${id}"]`;
  return `.mb-section${attribute.repeat(SCOPE_WEIGHT)}`;
}

export const newStyleBudget = (): StyleBudget => ({ glass: LIMITS.glassElements });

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
const SCOPE_WEIGHT = 3;
const BACKDROP = ['backdrop-filter', '-webkit-backdrop-filter'];
const SUPPORTS_BACKDROP = '(backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))';
const FORBIDDEN = /url\(|image-set|@import|expression|position:\s*(?:fixed|sticky)/i;
const RULE_ALLOWED = /^[\w\s.,%#()+\-:;{}[\]="!@]+$/;

const px = (value: number) => `${String(value)}px`;
const pct = (value: number) => `${String(value)}%`;
const fraction = (value: number) => String(value / 100);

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

interface Context {
  id: string;
  ink: Ink;
  grounds: readonly string[];
  budget: StyleBudget;
  section: Section;
}

interface Compiled {
  rules: string[];
  ink: Ink;
  grounds: readonly string[];
}

const important = (declarations: readonly string[]) =>
  declarations.map((declaration) => `${declaration} !important`);

const inkDeclarations = (ink: Ink) => [
  `color: ${ink.fg}`,
  `--mb-fg: ${ink.fg}`,
  `--mb-muted: ${ink.muted}`,
  `--mb-accent-text: ${ink.accent}`,
];

function boxDeclarations(style: ElementStyle) {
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
  if (style.opacity !== undefined) declarations.push(`opacity: ${fraction(style.opacity)}`);
  const filter = style.filter && filterOf(style.filter);
  if (filter) declarations.push(`filter: ${filter}`);
  const transform = style.transform && transformOf(style.transform);
  if (transform) declarations.push(`transform: ${transform}`);
  if (style.blend) declarations.push(`mix-blend-mode: ${style.blend}`);
  return declarations;
}

function compileTarget(target: StyleTarget, style: ElementStyle, context: Context): Compiled {
  const selector = `${scopeOf(context.id)}${PART[target]}`;
  const declarations: string[] = target === 'background' ? [...OVERLAY] : [];
  const painted: string[] = [];
  const extra: string[] = [];
  const layers = style.background ?? [];
  let grounds = over(context.grounds, layers);
  let ink = inkOver(context.ink, grounds);
  if (layers.length > 0) {
    painted.push(`background-image: ${layers.map(layerOf).join(', ')}`);
    if (style.animation?.preset === 'gradient_shift') painted.push('background-size: 200% 200%');
  }
  const { glass } = style;
  const weight = glassWeight(context.section, target);
  const mark = target === 'section' ? important : (list: readonly string[]) => list;
  if (glass !== undefined && context.budget.glass >= weight) {
    context.budget.glass -= weight;
    const settled = resolveGlass(glass, grounds, ink.fg);
    grounds = settled.grounds;
    ink = inkOver(ink, grounds);
    const solid = middle(grounds);
    const backdrop = BACKDROP.map(
      (name) => `${name}: blur(${px(glass.blur)}) saturate(${pct(glass.saturation)})`,
    );
    const tint = `background-color: color-mix(in srgb, ${glass.tint} ${pct(settled.opacity)}, transparent)`;
    declarations.push(`background-color: ${solid}`);
    if (glass.highlight) declarations.push('border: 1px solid rgba(255, 255, 255, 0.3)');
    const plain = [...BACKDROP.map((name) => `${name}: none`), `background-color: ${solid}`];
    extra.push(
      `@supports (${SUPPORTS_BACKDROP}) { ${selector} { ${mark([...backdrop, tint]).join('; ')} } }`,
      `@media (prefers-reduced-transparency: reduce) { ${selector} { ${mark(plain).join('; ')} } }`,
    );
  }
  declarations.push(...boxDeclarations(style));
  const repaint = layers.length > 0 || glass !== undefined;
  if (!sameInk(ink, context.ink) || (repaint && target === 'button')) {
    declarations.push(...inkDeclarations(ink));
  }
  declarations.push(...painted);
  const rules = declarations.length > 0 ? [`${selector} { ${mark(declarations).join('; ')} }`] : [];
  rules.push(...extra);
  if (style.animation) {
    const motion = mark([`animation: ${animationOf(style.animation)}`]).join('; ');
    rules.push(`@media (prefers-reduced-motion: no-preference) { ${selector} { ${motion} } }`);
  }
  return { rules, ink, grounds };
}

export const isSafeRule = (rule: string) => RULE_ALLOWED.test(rule) && !FORBIDDEN.test(rule);

export function compileSectionStyle(
  section: Section,
  theme: Site['theme'],
  budget: StyleBudget,
): string[] {
  if (section.style === undefined) return [];
  const parsed = sectionStyleSchema.safeParse(section.style);
  if (!parsed.success) return [];
  const style = parsed.data;
  const palette = sectionPalette(section.background, theme.pageBg, theme.accent);
  let context: Context = {
    id: section.id,
    ink: { fg: palette.fg, muted: palette.muted, accent: palette.accentText },
    grounds: palette.stops,
    budget,
    section,
  };
  const rules: string[] = [];
  for (const target of STYLE_TARGETS) {
    const element = style[target];
    if (element === undefined) continue;
    const compiled = compileTarget(target, element, context);
    rules.push(...compiled.rules);
    if (target === 'section' || target === 'background') {
      context = { ...context, ink: compiled.ink, grounds: compiled.grounds };
    }
  }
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
