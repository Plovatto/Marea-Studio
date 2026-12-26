import { siteSchema, type Site } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import example from '../../schema/examples/basic-site.json';
import {
  applyEffect,
  colorsOf,
  EFFECT_IDS,
  EFFECT_INTENSITIES,
  followTheme,
  type EffectId,
  type EffectIntensity,
} from '../src/index.ts';

const base = (): Site => siteSchema.parse(example);

const RETHEMED = { pageBg: '#0B0B10', accent: '#8B7CFF', accent2: '#FF7A3D' };

const withStyle = (site: Site, style: Site['sections'][number]['style']): Site => ({
  ...site,
  sections: site.sections.map((section, index) => (index === 0 ? { ...section, style } : section)),
});

const styleWith = (site: Site, id: EffectId, intensity: EffectIntensity, theme = site.theme) => {
  const applied = applyEffect(undefined, { id, intensity }, colorsOf(theme));
  if (!applied.ok) throw new Error(`${id} ${intensity} does not apply`);
  return applied.style;
};

describe('followTheme', () => {
  it('re-expands an applied effect with the new theme colors', () => {
    const site = base();
    const decorated = withStyle(site, styleWith(site, 'title-glow', 'medium'));
    const next = followTheme(decorated, { ...site.theme, ...RETHEMED });
    expect(next.theme).toEqual({ ...site.theme, ...RETHEMED });
    expect(next.sections[0]?.style).toEqual(
      styleWith(site, 'title-glow', 'medium', { ...site.theme, ...RETHEMED }),
    );
    expect(next.sections[0]?.style).not.toEqual(decorated.sections[0]?.style);
    expect(siteSchema.safeParse(next).success).toBe(true);
  });

  it.each(EFFECT_IDS)('%s follows the theme at every intensity', (id) => {
    const site = base();
    const theme = { ...site.theme, ...RETHEMED };
    for (const intensity of EFFECT_INTENSITIES) {
      const next = followTheme(withStyle(site, styleWith(site, id, intensity)), theme);
      expect(next.sections[0]?.style, `${id} ${intensity}`).toEqual(
        styleWith(site, id, intensity, theme),
      );
    }
  });

  it('keeps a part the owner changed by hand and follows the untouched parts', () => {
    const site = base();
    const first = styleWith(site, 'title-glow', 'soft');
    const second = styleWith(site, 'glass-clear', 'soft');
    const tweaked = { ...first, title: { ...first.title, opacity: 90 }, ...second };
    const next = followTheme(withStyle(site, tweaked), { ...site.theme, ...RETHEMED });
    const theme = { ...site.theme, ...RETHEMED };
    expect(next.sections[0]?.style?.title).toEqual(tweaked.title);
    expect(next.sections[0]?.style?.card).toEqual(
      styleWith(site, 'glass-clear', 'soft', theme).card,
    );
  });

  it('leaves a style that no effect made exactly as it is', () => {
    const own = {
      card: { opacity: 80, radius: { topLeft: 8, topRight: 8, bottomRight: 8, bottomLeft: 8 } },
    };
    const site = withStyle(base(), own);
    const next = followTheme(site, { ...site.theme, ...RETHEMED });
    expect(next.sections).toBe(site.sections);
  });

  it('returns the same sections when the effect colors did not change', () => {
    const site = withStyle(base(), styleWith(base(), 'title-glow', 'strong'));
    const next = followTheme(site, { ...site.theme, fontBody: 'Lora' });
    expect(next.sections).toBe(site.sections);
    expect(next.theme.fontBody).toBe('Lora');
  });

  it('treats an upper and a lower case hex as the same color', () => {
    const site = withStyle(base(), styleWith(base(), 'title-glow', 'strong'));
    const next = followTheme(site, { ...site.theme, accent: site.theme.accent.toLowerCase() });
    expect(next.sections).toBe(site.sections);
  });

  it('does not touch sections without a style', () => {
    const site = base();
    const next = followTheme(site, { ...site.theme, ...RETHEMED });
    expect(next.sections).toBe(site.sections);
  });
});
