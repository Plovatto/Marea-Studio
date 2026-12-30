import { BUTTON_STYLES, CARD_STYLES, SIZES } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { styles } from './styles-source.ts';
import { cta, html, pricing } from './fixtures.ts';

describe('theme', () => {
  it('turns the theme into CSS variables', () => {
    const page = html([cta], {
      accent: '#0E6E78',
      fontHeading: 'Fraunces',
      headingWeight: 300,
      radius: 22,
      titleSize: 'gg',
    });
    expect(page).toContain('--mb-accent:#0E6E78');
    expect(page).toContain('--mb-font-heading:&#x27;Fraunces&#x27;');
    expect(page).toContain('--mb-heading-weight:300');
    expect(page).toContain('--mb-radius:22px');
    expect(page).toContain('--mb-title-scale:1.32');
  });

  it.each([
    ['#FFFFFF', '#0B0B10'],
    ['#101010', '#FFFFFF'],
  ])('picks readable text on the accent %s', (accent, onAccent) => {
    expect(html([cta], { accent })).toContain(`--mb-on-accent:${onAccent}`);
  });

  it.each([
    ['#FFFFFF', '#16151A'],
    ['#0B0B10', '#F4F2EE'],
  ])('picks readable text on the page %s', (pageBg, fg) => {
    expect(html([cta], { pageBg })).toContain(`--mb-fg:${fg}`);
  });

  it('marks the title case', () => {
    expect(html([cta], { titleCase: 'upper' })).toContain('data-title-case="upper"');
  });

  it('marks the button style, size and capitals', () => {
    const page = html([cta, pricing], { button: 'neon', buttonSize: 'g', buttonUpper: true });
    expect(page).toContain('data-style="neon"');
    expect(page).toContain('data-size="g"');
    expect(page).toContain('data-upper="true"');
  });
});

describe('style sheet', () => {
  it.each([...BUTTON_STYLES, 'secundario'])('styles the %s button', (style) => {
    expect(styles).toContain(`.mb-button[data-style='${style}']`);
  });

  it.each(CARD_STYLES)('styles the %s card', (style) => {
    expect(styles).toContain(`.mb-card[data-style='${style}']`);
  });

  it.each(SIZES)('sizes the %s button', (size) => {
    expect(styles).toContain(`.mb-button[data-size='${size}']`);
  });
});
