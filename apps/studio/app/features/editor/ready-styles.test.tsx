import { fontsMissingGlyphs, siteSchema } from '@marea/schema';
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { applyReadyStyle, matchingReadyStyle, READY_STYLES } from './ready-styles.ts';
import { open, site } from './render-editor.tsx';

const other = {
  ...site,
  theme: {
    ...site.theme,
    buttonSize: 'g',
    buttonUpper: true,
    buttonArrow: true,
    titleSize: 'gg',
    titleCase: 'upper',
    energy: 85,
  },
} as const;

const group = () => screen.getByRole('group', { name: 'Estilos prontos' });
const radio = (name: string) => within(group()).getByRole<HTMLInputElement>('radio', { name });
const checked = () =>
  within(group())
    .getAllByRole<HTMLInputElement>('radio')
    .filter((entry) => entry.checked);
const canvasStyle = () =>
  document.querySelector('[data-testid="canvas"] .mb-site')?.getAttribute('style') ?? '';
const undo = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Desfazer' });

afterEach(cleanup);

describe('ready styles', () => {
  it('lists nine styles that are all valid themes with latin-ext fonts', () => {
    expect(READY_STYLES).toHaveLength(9);
    for (const style of READY_STYLES) {
      const applied = applyReadyStyle(site, style.id);
      expect(siteSchema.shape.theme.parse(applied.theme)).toEqual(applied.theme);
      expect(
        fontsMissingGlyphs({ theme: applied.theme, i18n: { ...site.i18n, enabled: ['pl'] } }),
      ).toEqual([]);
    }
  });

  it('changes only the fields a style owns', () => {
    const applied = applyReadyStyle(other, 'paperInk');

    expect(applied.theme).toEqual({
      ...other.theme,
      pageBg: '#F6F0E6',
      accent: '#C2410C',
      accent2: '#1F3A5F',
      fontHeading: 'Fraunces',
      fontBody: 'Lora',
      headingWeight: 600,
      button: 'sublinhado',
      card: 'papel',
      radius: 6,
    });
    expect(applied.sections).toBe(other.sections);
  });

  it('keeps the same site when the style is already applied', () => {
    const applied = applyReadyStyle(site, 'tech');

    expect(applyReadyStyle(applied, 'tech')).toBe(applied);
  });

  it('matches a style only while every one of its fields is unchanged', () => {
    const applied = applyReadyStyle(site, 'sweet');

    expect(matchingReadyStyle(applied.theme)).toBe('sweet');
    expect(matchingReadyStyle({ ...applied.theme, card: 'limpo' })).toBeUndefined();
  });

  it('applies a style from the Appearance tab as a single undo step', async () => {
    const user = open();
    await user.click(screen.getByRole('tab', { name: 'Aparência' }));
    const before = canvasStyle();

    await user.click(radio('Tecnologia'));

    expect(checked()).toEqual([radio('Tecnologia')]);
    expect(canvasStyle()).toContain("--mb-font-heading: 'Space Grotesk'");

    await user.click(undo());

    expect(canvasStyle()).toBe(before);
    expect(undo().disabled).toBe(true);
  });
});
