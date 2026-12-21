import { siteSchema, type Site } from '@marea/schema';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { contrast, mix } from '../src/colors.ts';
import { renderSite, StylePreview } from '../src/index.ts';
import styles from '../src/styles.css?raw';
import { site } from './fixtures.ts';

const BUTTON = {
  id: 'mybutton01',
  name: 'Neon',
  border: { width: 2, color: '#0E6E78' },
  radius: 999,
  shadow: { y: 8, blur: 24, color: '#000000', opacity: 30 },
  glow: { size: 18, color: '#0E6E78' },
  animation: 'pulsar',
};

const CARD = {
  id: 'mycard0001',
  name: 'Onda',
  gradient: { from: '#0E6E78', to: '#FF7A3D', angle: 135 },
};

function styled(changes: { buttons?: unknown[]; cards?: unknown[]; theme?: object }): Site {
  return siteSchema.parse({
    ...site,
    theme: { ...site.theme, ...changes.theme },
    customStyles: { buttons: changes.buttons ?? [], cards: changes.cards ?? [] },
  });
}

const oneLine = (css: string) => css.split(/\s+/).join(' ');

const page = (value: Site) => renderToStaticMarkup(renderSite(value, 'pt-BR'));

const root = (markup: string) => markup.slice(0, markup.indexOf('>'));

describe('custom styles on the page', () => {
  it('writes the chosen button and card as variables built from their values', () => {
    const markup = root(
      page(
        styled({
          buttons: [BUTTON],
          cards: [CARD],
          theme: { customButton: BUTTON.id, customCard: CARD.id },
        }),
      ),
    );
    expect(markup).toContain('data-custom-button="pulsar"');
    expect(markup).toContain('data-custom-card="parado"');
    expect(markup).toContain('--mb-cb-border:2px solid #0E6E78');
    expect(markup).toContain('--mb-cb-radius:999px');
    expect(markup).toContain(
      '--mb-cb-shadow:0 8px 24px color-mix(in srgb, #000000 30%, transparent), 0 0 18px #0E6E78',
    );
    expect(markup).toMatch(/--mb-cc-bg:linear-gradient\(135deg, #0E6E78, #[0-9A-F]{6}\)/);
    expect(markup).toMatch(/--mb-cc-fg:#[0-9A-Fa-f]{6}/);
    expect(markup).not.toContain('--mb-cb-bg');
  });

  it('draws a radial gradient and a flat fill', () => {
    const radial = { ...CARD, gradient: { ...CARD.gradient, angle: 'radial' } };
    const flat = { ...BUTTON, fill: '#112233', text: '#FFEEDD' };
    const markup = root(
      page(
        styled({
          buttons: [flat],
          cards: [radial],
          theme: { customButton: BUTTON.id, customCard: CARD.id },
        }),
      ),
    );
    expect(markup).toMatch(/--mb-cc-bg:radial-gradient\(circle, #0E6E78, #[0-9A-F]{6}\)/);
    expect(markup).toContain('--mb-cb-bg:#112233');
    expect(markup).toContain('--mb-cb-fg:#FFEEDD');
  });

  it('leaves the page untouched when no own style is chosen', () => {
    const markup = root(page(styled({ buttons: [BUTTON], cards: [CARD] })));
    expect(markup).not.toContain('data-custom-');
    expect(markup).not.toContain('--mb-cb-');
    expect(markup).not.toContain('--mb-cc-');
  });

  it('ships the fixed rules and keeps the motion behind the reduced motion query', () => {
    expect(oneLine(styles)).toContain('.mb-site[data-custom-button] .mb-button');
    expect(styles).toContain('.mb-site.mb-site[data-custom-card] .mb-card');
    for (const name of ['mb-custom-pulse', 'mb-custom-shine', 'mb-custom-float']) {
      expect(styles).toContain(`@keyframes ${name}`);
    }
    const motion = styles.slice(styles.indexOf('@keyframes mb-custom-pulse'));
    expect(motion.indexOf('@media (prefers-reduced-motion: no-preference)')).toBeLessThan(
      motion.indexOf("[data-custom-button='pulsar']"),
    );
  });
});

const READABLE = 4.5;

function variable(markup: string, name: string): string | undefined {
  const start = markup.indexOf(`${name}:`);
  if (start === -1) return undefined;
  const rest = markup.slice(start + name.length + 1);
  const end = rest.search(/[;"]/);
  return end === -1 ? rest : rest.slice(0, end);
}

function picked(button: object, card: object): string {
  return root(
    page(
      styled({
        buttons: [{ id: 'mybutton01', name: 'Botão', ...button }],
        cards: [{ id: 'mycard0001', name: 'Cartão', ...card }],
        theme: { customButton: 'mybutton01', customCard: 'mycard0001' },
      }),
    ),
  );
}

const required = (value: string | undefined): string => {
  if (value === undefined) throw new Error('missing variable');
  return value;
};

const gradientStops = (paint: string, from: string) => {
  const end = required(/#[0-9A-F]{6}(?=\)$)/.exec(paint)?.[0]);
  return [0, 0.25, 0.5, 0.75, 1].map((at) => mix(from, end, at));
};

describe('own styles keep text readable', () => {
  it('fixes a pale text on a pale fill and works out muted and accent text in the card', () => {
    const markup = picked(
      { fill: '#FFFFFF', text: '#F2F2F2' },
      { fill: '#FAFAFA', text: '#EEEEEE' },
    );
    expect(contrast(required(variable(markup, '--mb-cb-fg')), '#FFFFFF')).toBeGreaterThanOrEqual(
      READABLE,
    );
    for (const name of ['--mb-cc-fg', '--mb-cc-muted', '--mb-cc-accent']) {
      expect(contrast(required(variable(markup, name)), '#FAFAFA')).toBeGreaterThanOrEqual(
        READABLE,
      );
    }
    expect(markup).toContain('data-custom-card-ink="on"');
  });

  it('bends the gradient end so the text reads over the whole gradient', () => {
    const gradient = { from: '#FFFFFF', to: '#000000', angle: 90 };
    const markup = picked(
      { gradient, text: '#000000' },
      { gradient: { ...gradient, angle: 'radial' } },
    );
    for (const prefix of ['cb', 'cc']) {
      const fg = required(variable(markup, `--mb-${prefix}-fg`));
      const stops = gradientStops(required(variable(markup, `--mb-${prefix}-bg`)), '#FFFFFF');
      for (const stop of stops) expect(contrast(fg, stop)).toBeGreaterThanOrEqual(READABLE);
    }
    const muted = required(variable(markup, '--mb-cc-muted'));
    const stops = gradientStops(required(variable(markup, '--mb-cc-bg')), '#FFFFFF');
    for (const stop of stops) expect(contrast(muted, stop)).toBeGreaterThanOrEqual(READABLE);
  });

  it('checks a text-only button against the accent it falls back to', () => {
    const markup = picked({ text: site.theme.accent }, {});
    expect(variable(markup, '--mb-cb-bg')).toBeUndefined();
    expect(
      contrast(required(variable(markup, '--mb-cb-fg')), site.theme.accent),
    ).toBeGreaterThanOrEqual(READABLE);
  });

  it('keeps the section text colors in a card without its own fill', () => {
    const markup = picked({}, { text: '#FFFFFF' });
    expect(variable(markup, '--mb-cc-fg')).toBeUndefined();
    expect(variable(markup, '--mb-cc-muted')).toBeUndefined();
    expect(markup).not.toContain('data-custom-card-ink');
  });
});

const weight = (selector: string) =>
  ['.', '[', ':'].reduce((total, mark) => total + selector.split(mark).length - 1, 0);

describe('own card rules in the stylesheet', () => {
  it('outweighs the fan and deck card rules so background and text come together', () => {
    const own = '.mb-site.mb-site[data-custom-card] .mb-card';
    for (const later of [
      '.mb-fan > .mb-card:nth-child(odd)',
      '.mb-fan > .mb-card:nth-child(even)',
      ".mb-deck > .mb-card[data-depth='0']",
      ".mb-section[data-type='tilt_cards'] .mb-card",
    ]) {
      expect(styles).toContain(`${later} {`);
      expect(weight(own)).toBeGreaterThan(weight(later));
    }
  });

  it('points the muted, main and accent text of painted own cards at the readable values', () => {
    const start = styles.indexOf('.mb-site.mb-site[data-custom-card-ink] .mb-card {');
    const rule = styles.slice(start, styles.indexOf('}', start));
    expect(start).toBeGreaterThan(-1);
    expect(rule).toContain('--mb-muted: var(--mb-cc-muted);');
    expect(rule).toContain('--mb-fg: var(--mb-cc-fg);');
    expect(rule).toContain('--mb-accent-text: var(--mb-cc-accent);');
    for (const selector of ['.mb-per {', '.mb-deck-author {', '.mb-count-unit {']) {
      const at = styles.indexOf(selector);
      expect(styles.slice(at, styles.indexOf('}', at))).toContain('var(--mb-muted)');
    }
  });
});

describe('own style preview', () => {
  const value = styled({
    buttons: [BUTTON],
    cards: [CARD],
    theme: { customButton: BUTTON.id, customCard: CARD.id },
  });

  it('uses the variables and marks of the page', () => {
    const markup = renderToStaticMarkup(
      <StylePreview part="button" theme={value.theme} own={value.customStyles} />,
    );
    expect(markup).toContain('data-custom-button="pulsar"');
    expect(markup).toContain('--mb-cb-radius:999px');
    expect(markup).toContain('--mb-cc-bg:linear-gradient');
  });

  it('stays built in without the own styles', () => {
    const markup = renderToStaticMarkup(<StylePreview part="button" theme={value.theme} />);
    expect(markup).not.toContain('data-custom-');
  });

  it('leaves only the menu button out when the built-in style is the contrast one', () => {
    expect(oneLine(styles)).not.toMatch(/\[data-style='contraste'\] ?\)/);
    expect(styles).toContain("[data-style='contraste']:where(.mb-header *)");
  });
});
