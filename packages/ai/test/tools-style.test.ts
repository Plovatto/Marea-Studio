import { EFFECT_INTENSITIES } from '@marea/effects';
import { siteSchema } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { pageToolDeclarations, runTools, toolDeclarations } from '../src/index.ts';
import { pageForModel } from '../src/prompts/build.ts';
import { ruleProblems } from '../src/tools/hints.ts';
import { OFFERED_EFFECT_IDS } from '../src/tools/style-tools.ts';
import {
  apply,
  applied,
  BENEFITS,
  expectRefused,
  fixtureSite,
  FLOWER,
  HERO,
  makeContext,
  MISSING_ID,
  sectionIn,
} from './tools-fixture.ts';

const site = fixtureSite();

const solid = (color: string) => ({ type: 'solid', color });

const corners = (value: number) => ({
  topLeft: value,
  topRight: value,
  bottomRight: value,
  bottomLeft: value,
});

const card = { background: [solid('#FFFFFF')], radius: corners(12) };

const drawing = (overrides: Record<string, unknown> = {}) => ({
  sectionId: HERO,
  anchor: 'corner-tl',
  size: 30,
  rotation: 0,
  opacity: 60,
  art: FLOWER,
  ...overrides,
});

describe('apply_effect', () => {
  it('applies every offered effect at every intensity and keeps the site valid', () => {
    for (const effect of OFFERED_EFFECT_IDS) {
      for (const intensity of EFFECT_INTENSITIES) {
        const next = applied(site, 'apply_effect', { sectionId: BENEFITS, effect, intensity });
        expect(sectionIn(next, BENEFITS).style, `${effect} ${intensity}`).toBeDefined();
        expect(sectionIn(next, HERO)).toEqual(sectionIn(site, HERO));
      }
    }
  });

  it('never offers the two title effects that were not verified', () => {
    expect(OFFERED_EFFECT_IDS).not.toContain('title-glow');
    expect(OFFERED_EFFECT_IDS).not.toContain('title-shadow-hard');
    for (const effect of ['title-glow', 'title-shadow-hard']) {
      expectRefused(
        site,
        'apply_effect',
        { sectionId: HERO, effect, intensity: 'soft' },
        'ai.tool_args_invalid',
      );
    }
  });

  it.each([
    [{ sectionId: HERO, effect: 'not-an-effect', intensity: 'soft' }],
    [{ sectionId: HERO, effect: 'aurora', intensity: 'extreme' }],
    [{ sectionId: HERO, effect: 'aurora' }],
    [{ sectionId: HERO, effect: 'aurora', intensity: 'soft', css: 'position: fixed' }],
    [{ sectionId: HERO, effect: 'aurora', intensity: 'soft', style: {} }],
  ])('refuses %j', (args) => {
    expectRefused(site, 'apply_effect', args, 'ai.tool_args_invalid');
  });

  it('answers a section that is not on the page with a missing target', () => {
    expectRefused(
      site,
      'apply_effect',
      { sectionId: MISSING_ID, effect: 'aurora', intensity: 'soft' },
      'ai.tool_target_missing',
    );
  });

  it('colors the effect with the theme of the page', () => {
    const themed = { ...site, theme: { ...site.theme, accent: '#123456' } };
    const next = applied(themed, 'apply_effect', {
      sectionId: BENEFITS,
      effect: 'btn-neon',
      intensity: 'strong',
    });
    expect(JSON.stringify(sectionIn(next, BENEFITS).style).toLowerCase()).toContain('#123456');
  });

  it('reports the parts it replaced and nothing the first time', () => {
    const first = apply(site, 'apply_effect', {
      sectionId: BENEFITS,
      effect: 'btn-neon',
      intensity: 'medium',
    });
    expect(first.ok && first.patch.replaced).toEqual([]);
    if (!first.ok) throw new Error('refused');
    const second = apply(first.patch.site, 'apply_effect', {
      sectionId: BENEFITS,
      effect: 'btn-sheen',
      intensity: 'medium',
    });
    expect(second.ok && second.patch.replaced).toEqual(['button']);
  });
});

describe('set_style', () => {
  it('sets a part and keeps the others', () => {
    const first = applied(site, 'set_style', { sectionId: BENEFITS, style: { card } });
    const second = applied(first, 'set_style', {
      sectionId: BENEFITS,
      style: { title: { opacity: 90 } },
    });
    const parts = Object.keys(sectionIn(second, BENEFITS).style ?? {});
    parts.sort((first, other) => first.localeCompare(other));
    expect(parts).toEqual(['card', 'title']);
  });

  it('replaces a part as a whole', () => {
    const first = applied(site, 'set_style', {
      sectionId: BENEFITS,
      style: { card: { ...card, opacity: 80 } },
    });
    const second = applied(first, 'set_style', { sectionId: BENEFITS, style: { card } });
    expect(sectionIn(second, BENEFITS).style?.card?.opacity).toBeUndefined();
  });

  it('clears one part only and drops the style when nothing is left', () => {
    const first = applied(site, 'set_style', {
      sectionId: BENEFITS,
      style: { card, title: { opacity: 90 } },
    });
    const second = applied(first, 'set_style', { sectionId: BENEFITS, clear: ['card'] });
    expect(Object.keys(sectionIn(second, BENEFITS).style ?? {})).toEqual(['title']);
    const third = applied(second, 'set_style', { sectionId: BENEFITS, clear: ['title'] });
    expect(sectionIn(third, BENEFITS).style).toBeUndefined();
  });

  it.each([
    ['nothing to do', { sectionId: BENEFITS }],
    ['an empty style', { sectionId: BENEFITS, style: {} }],
    ['clearing and setting one part', { sectionId: BENEFITS, style: { card }, clear: ['card'] }],
    ['a part that does not exist', { sectionId: BENEFITS, style: { footer: card } }],
    ['a field that does not exist', { sectionId: BENEFITS, style: { card: { css: 'x: y' } } }],
    ['a radius out of range', { sectionId: BENEFITS, style: { card: { radius: corners(99) } } }],
    [
      'an image in the fill',
      {
        sectionId: BENEFITS,
        style: { card: { background: [solid('url(https://x.test/a.png)')] } },
      },
    ],
    ['a color name', { sectionId: BENEFITS, style: { card: { background: [solid('red')] } } }],
    [
      'two continuous animations',
      {
        sectionId: BENEFITS,
        style: {
          card: { animation: { preset: 'float', duration: 4000 } },
          title: { animation: { preset: 'pulse', duration: 4000 } },
        },
      },
    ],
    ['text where a style goes', { sectionId: BENEFITS, style: 'position: fixed' }],
    [
      'a blend mode that is not allowed',
      { sectionId: BENEFITS, style: { card: { blend: 'difference' } } },
    ],
  ])('refuses %s', (_name, args) => {
    expectRefused(site, 'set_style', args, 'ai.tool_args_invalid');
  });

  it('answers a section that is not on the page with a missing target', () => {
    expectRefused(
      site,
      'set_style',
      { sectionId: MISSING_ID, style: { card } },
      'ai.tool_target_missing',
    );
  });
});

describe('add_decoration', () => {
  it('adds a drawing with an id made by the server', () => {
    const next = applied(site, 'add_decoration', drawing());
    expect(sectionIn(next, HERO).decorations).toEqual([
      { id: 'new00000001', anchor: 'corner-tl', size: 30, rotation: 0, opacity: 60, art: FLOWER },
    ]);
  });

  it('refuses a model id of its own', () => {
    expectRefused(site, 'add_decoration', drawing({ id: 'chosen00001' }), 'ai.tool_args_invalid');
  });

  it.each([
    ['svg text', { art: '<svg viewBox="0 0 10 10"><circle r="4"/></svg>' }],
    ['a script element', { art: { tag: 'script', attrs: {} } }],
    [
      'an event attribute',
      { art: { ...FLOWER, children: [{ tag: 'circle', attrs: { r: 4, onload: 'x()' } }] } },
    ],
    [
      'a link',
      {
        art: {
          ...FLOWER,
          children: [{ tag: 'circle', attrs: { r: 4, fill: 'url(https://x.test)' } }],
        },
      },
    ],
    [
      'a color that is not a token',
      { art: { ...FLOWER, children: [{ tag: 'circle', attrs: { r: 4, fill: '#ff0000' } }] } },
    ],
    ['a rotation out of range', { rotation: 181 }],
    ['a size out of range', { size: 101 }],
    ['an anchor that does not exist', { anchor: 'center' }],
    ['no art', { art: undefined }],
  ])('refuses %s', (_name, overrides) => {
    expectRefused(site, 'add_decoration', drawing(overrides), 'ai.tool_args_invalid');
  });

  it('refuses a drawing that is too opaque behind the title', () => {
    expectRefused(
      site,
      'add_decoration',
      drawing({ anchor: 'behind-title', opacity: 41 }),
      'ai.tool_rejected',
    );
    const allowed = applied(
      site,
      'add_decoration',
      drawing({ anchor: 'behind-title', opacity: 40 }),
    );
    expect(sectionIn(allowed, HERO).decorations).toHaveLength(1);
  });

  it('refuses the thirteenth drawing of a page', () => {
    const ctx = makeContext();
    let next = site;
    for (let count = 0; count < 12; count += 1) {
      next = applied(next, 'add_decoration', drawing(), ctx);
    }
    expect(siteSchema.safeParse(next).success).toBe(true);
    const result = apply(next, 'add_decoration', drawing(), ctx);
    expect(result).toMatchObject({ ok: false, code: 'ai.tool_rejected' });
  });

  it('answers a section that is not on the page with a missing target', () => {
    expectRefused(
      site,
      'add_decoration',
      drawing({ sectionId: MISSING_ID }),
      'ai.tool_target_missing',
    );
  });
});

describe('add_decoration on a section that draws no art', () => {
  it.each([
    ['a background effect', { sectionId: BENEFITS, effect: 'aurora', intensity: 'soft' }],
    ['glass', { sectionId: BENEFITS, effect: 'glass-clear', intensity: 'soft' }],
  ])('is refused with %s', (_name, effect) => {
    const styled = applied(site, 'apply_effect', effect);
    expectRefused(styled, 'add_decoration', drawing({ sectionId: BENEFITS }), 'ai.tool_rejected');
  });

  it('is allowed with an opaque card and in another section', () => {
    const styled = applied(site, 'apply_effect', {
      sectionId: BENEFITS,
      effect: 'paper',
      intensity: 'soft',
    });
    const next = applied(styled, 'add_decoration', drawing({ sectionId: BENEFITS }));
    expect(sectionIn(next, BENEFITS).decorations).toHaveLength(1);
    expect(applied(styled, 'add_decoration', drawing({ sectionId: HERO }))).toBeDefined();
  });
});

describe('the rule check of the repair pass', () => {
  const full = () => {
    const ctx = makeContext();
    let next = site;
    for (let count = 0; count < 12; count += 1) {
      next = applied(next, 'add_decoration', drawing(), ctx);
    }
    return next;
  };

  it('flags a drawing the page cannot take and lets a replacement through', () => {
    const next = full();
    expect(ruleProblems(next, [{ name: 'add_decoration', args: drawing() }])).toHaveLength(1);
    expect(
      ruleProblems(next, [
        { name: 'remove_decoration', args: { sectionId: HERO, decorationId: 'new00000001' } },
        { name: 'add_decoration', args: drawing() },
      ]),
    ).toEqual([]);
  });

  it('names only safe paths and no text of the model', () => {
    const problems = ruleProblems(site, [
      { name: 'add_decoration', args: drawing({ anchor: 'behind-title', opacity: 90 }) },
    ]);
    expect(problems).toEqual(['add_decoration breaks a rule of the page: decorations.0']);
  });
});

describe('remove_decoration', () => {
  it('removes one drawing by its id and keeps the others', () => {
    const ctx = makeContext();
    const first = applied(site, 'add_decoration', drawing(), ctx);
    const second = applied(first, 'add_decoration', drawing({ anchor: 'corner-br' }), ctx);
    const next = applied(second, 'remove_decoration', {
      sectionId: HERO,
      decorationId: 'new00000001',
    });
    expect(sectionIn(next, HERO).decorations?.map((entry) => entry.anchor)).toEqual(['corner-br']);
  });

  it('answers an id that is not in the section with a missing target', () => {
    expectRefused(
      site,
      'remove_decoration',
      { sectionId: HERO, decorationId: 'nothing0001' },
      'ai.tool_target_missing',
    );
  });
});

describe('one answer with style tools', () => {
  const calls = [
    {
      name: 'apply_effect',
      args: { sectionId: BENEFITS, effect: 'glass-clear', intensity: 'soft' },
    },
    { name: 'add_decoration', args: drawing() },
    { name: 'set_style', args: { sectionId: HERO, style: { title: { opacity: 90 } } } },
  ];

  it('is one undo step with the page before and after', () => {
    const run = runTools({ site, rev: 4 }, calls, makeContext());

    expect(run.steps.every((step) => step.ok)).toBe(true);
    expect(run.rev).toBe(5);
    expect(run.undoGroup?.before).toBe(site);
    expect(run.undoGroup?.after).toBe(run.site);
    expect(sectionIn(run.site, BENEFITS).style).toBeDefined();
    expect(sectionIn(run.site, HERO).decorations).toHaveLength(1);
  });

  it('keeps the steps that held when another is refused', () => {
    const bad = {
      name: 'apply_effect',
      args: { sectionId: HERO, effect: 'nope', intensity: 'soft' },
    };
    const run = runTools({ site, rev: 4 }, [calls[0] ?? bad, bad, calls[1] ?? bad], makeContext());

    expect(run.steps.map((step) => step.ok)).toEqual([true, false, true]);
    expect(run.undoGroup?.before).toBe(site);
  });
});

describe('what the model sees', () => {
  it('declares the four style tools with closed lists', () => {
    const names = toolDeclarations().map((tool) => tool.name);
    expect(names).toEqual(
      expect.arrayContaining(['apply_effect', 'set_style', 'add_decoration', 'remove_decoration']),
    );
    const effect = toolDeclarations().find((tool) => tool.name === 'apply_effect');
    expect(JSON.stringify(effect?.parametersJsonSchema)).not.toContain('title-glow');
  });

  it('keeps the style tools out of the creation of a page', () => {
    const names = pageToolDeclarations().map((tool) => tool.name);
    expect(names).toContain('set_theme');
    for (const name of ['apply_effect', 'set_style', 'add_decoration', 'remove_decoration']) {
      expect(names).not.toContain(name);
    }
  });

  it('declares the style of set_style as a plain object, not the whole schema', () => {
    const declared = toolDeclarations().find((tool) => tool.name === 'set_style');
    expect(JSON.stringify(declared?.parametersJsonSchema).length).toBeLessThan(1500);
    const all = JSON.stringify(toolDeclarations()).length;
    expect(all).toBeLessThan(40_000);
  });

  it('shows a drawing by its numbers and never its art', () => {
    const withDrawing = applied(site, 'add_decoration', drawing());
    const text = pageForModel(withDrawing);

    expect(text).not.toContain('"art"');
    expect(text).not.toContain('"children"');
    const shown = z
      .object({ sections: z.array(z.object({ decorations: z.unknown().optional() })) })
      .parse(JSON.parse(text));
    expect(shown.sections[0]?.decorations).toEqual([
      { id: 'new00000001', anchor: 'corner-tl', size: 30, rotation: 0, opacity: 60, shapes: 2 },
    ]);
    expect(text.length).toBeLessThan(JSON.stringify(withDrawing).length);
  });

  it('keeps the page text of a page without drawings as it was', () => {
    expect(pageForModel(site)).toBe(JSON.stringify({ ...site, translations: undefined }));
  });
});
