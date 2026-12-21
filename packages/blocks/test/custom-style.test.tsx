import { siteSchema, type Site } from '@marea/schema';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { renderSite } from '../src/index.ts';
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
    expect(markup).toContain('--mb-cc-bg:linear-gradient(135deg, #0E6E78, #FF7A3D)');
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
    expect(markup).toContain('--mb-cc-bg:radial-gradient(circle, #0E6E78, #FF7A3D)');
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
    expect(styles).toContain('.mb-site[data-custom-button] .mb-button');
    expect(styles).toContain('.mb-site[data-custom-card] .mb-card');
    for (const name of ['mb-custom-pulse', 'mb-custom-shine', 'mb-custom-float']) {
      expect(styles).toContain(`@keyframes ${name}`);
    }
    const motion = styles.slice(styles.indexOf('@keyframes mb-custom-pulse'));
    expect(motion.indexOf('@media (prefers-reduced-motion: no-preference)')).toBeLessThan(
      motion.indexOf("[data-custom-button='pulsar']"),
    );
  });
});
