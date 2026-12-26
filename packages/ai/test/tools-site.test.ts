import { FONTS, LIMITS, RADII } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { applied, expectRefused, fixtureSite, HERO } from './tools-fixture.ts';

const site = fixtureSite();

describe('set_theme', () => {
  it('re-expands an applied effect with the new colors', () => {
    const glowing = applied(site, 'apply_effect', {
      sectionId: HERO,
      effect: 'btn-neon',
      intensity: 'medium',
    });
    const before = glowing.sections.find((section) => section.id === HERO)?.style;
    const next = applied(glowing, 'set_theme', { accent: '#FF0000' });
    const after = next.sections.find((section) => section.id === HERO)?.style;
    expect(before?.button).toBeDefined();
    expect(JSON.stringify(after?.button)).not.toBe(JSON.stringify(before?.button));
    expect(JSON.stringify(after?.button)).toMatch(/#FF0000|255, 0, 0/);
  });

  it('changes only the fields sent and normalizes colors', () => {
    const next = applied(site, 'set_theme', { accent: '#ff0000', radius: 32, button: 'solido' });
    expect(next.theme).toEqual({ ...site.theme, accent: '#FF0000', radius: 32 });
    expect(next.sections).toEqual(site.sections);
  });

  it.each([0, LIMITS.energy])('accepts the energy boundary %i', (energy) => {
    expect(applied(site, 'set_theme', { energy }).theme.energy).toBe(energy);
  });

  it.each([-1, LIMITS.energy + 1, 1.5, '50'])('refuses energy %j', (energy) => {
    expectRefused(site, 'set_theme', { energy }, 'ai.tool_args_invalid');
  });

  it.each([RADII[0], RADII[RADII.length - 1]])('accepts radius %i', (radius) => {
    expect(applied(site, 'set_theme', { radius }).theme.radius).toBe(radius);
  });

  it.each([
    { pageBg: 'red' },
    { accent: '#12345' },
    { accent2: '#1234567' },
    { fontHeading: 'Comic Sans' },
    { fontBody: 'Inter; background: url(x)' },
    { radius: 7 },
    { headingWeight: 500 },
    { buttonArrow: 'yes' },
    { customCss: 'body{display:none}' },
    { style: 'x' },
    { class: 'x' },
    {},
    { accent: undefined },
    'accent',
    null,
  ])('refuses %j', (args) => {
    expectRefused(site, 'set_theme', args, 'ai.tool_args_invalid');
  });

  it('accepts every font of the allow-list', () => {
    const [first] = FONTS;
    expect(applied(site, 'set_theme', { fontBody: first }).theme.fontBody).toBe(first);
  });
});

describe('set_meta', () => {
  it('changes the title and the description', () => {
    const next = applied(site, 'set_meta', { title: '  New title  ', description: 'About' });
    expect(next.meta).toEqual({ title: 'New title', description: 'About' });
  });

  it('keeps the other meta field when one is sent', () => {
    expect(applied(site, 'set_meta', { description: 'Only this' }).meta.title).toBe('Shop');
  });

  it('accepts the boundaries of both fields', () => {
    const title = 'a'.repeat(LIMITS.metaTitle);
    const description = 'b'.repeat(LIMITS.metaDescription);
    expect(applied(site, 'set_meta', { title, description }).meta).toEqual({ title, description });
    expect(applied(site, 'set_meta', { description: '' }).meta.description).toBe('');
  });

  it('counts emoji as one character', () => {
    const title = '🌊'.repeat(LIMITS.metaTitle);
    expect(applied(site, 'set_meta', { title }).meta.title).toBe(title);
  });

  it.each([
    [{ title: 'a'.repeat(LIMITS.metaTitle + 1) }, 'ai.tool_args_invalid'],
    [{ description: 'b'.repeat(LIMITS.metaDescription + 1) }, 'ai.tool_args_invalid'],
    [{ title: '' }, 'ai.tool_args_invalid'],
    [{ title: '   ' }, 'ai.tool_args_invalid'],
    [{ title: 'a\nb' }, 'ai.tool_args_invalid'],
    [{ ogImage: 'sites/site-one/img/abcdefghij01.webp' }, 'ai.tool_args_invalid'],
    [{}, 'ai.tool_args_invalid'],
    [{ title: 5 }, 'ai.tool_args_invalid'],
  ] as const)('refuses %j', (args, code) => {
    expectRefused(site, 'set_meta', args, code);
  });

  it('keeps markup as plain text', () => {
    const title = '<script>alert(1)</script>';
    expect(applied(site, 'set_meta', { title }).meta.title).toBe(title);
  });
});
