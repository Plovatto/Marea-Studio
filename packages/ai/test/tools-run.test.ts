import { describe, expect, it } from 'vitest';
import {
  applyToolCall,
  commitPatch,
  MAX_TOOL_CALLS,
  runTools,
  TOOLS,
  toolDeclarations,
} from '../src/index.ts';
import {
  apply,
  expectRefused,
  fixtureSite,
  HERO,
  makeContext,
  MISSING_ID,
  sectionIn,
} from './tools-fixture.ts';

const site = fixtureSite();

interface Variant {
  properties: Record<string, unknown>;
  required: string[];
  additionalProperties: boolean;
}
const hide = (hidden: boolean, sectionId = HERO) => ({
  name: 'set_section_hidden',
  args: { sectionId, hidden },
});

describe('the tool list', () => {
  it('is a closed list of seventeen names', () => {
    expect(TOOLS.map((tool) => tool.name)).toEqual([
      'set_theme',
      'set_meta',
      'update_text',
      'add_section',
      'move_section',
      'set_section_hidden',
      'set_variant',
      'add_item',
      'update_item',
      'remove_item',
      'set_background',
      'set_animation',
      'create_custom_style',
      'apply_effect',
      'set_style',
      'add_decoration',
      'remove_decoration',
    ]);
  });

  it.each(['remove_section', 'remove_custom_style', '__proto__', 'constructor', 'toString', ''])(
    'refuses the unknown tool %j',
    (name) => {
      expectRefused(site, name, {}, 'ai.tool_unknown');
      expect(apply(site, name, {})).toEqual({ ok: false, code: 'ai.tool_unknown', params: {} });
    },
  );

  it('derives one declaration per tool from the argument schemas', () => {
    const declarations = toolDeclarations();
    expect(declarations.map((entry) => entry.name)).toEqual(TOOLS.map((tool) => tool.name));
    for (const declaration of declarations) {
      expect(declaration.description.length).toBeGreaterThan(20);
      expect(declaration.parametersJsonSchema).toMatchObject({
        type: 'object',
        additionalProperties: false,
      });
      expect(declaration.parametersJsonSchema).not.toHaveProperty('$schema');
      expect(JSON.parse(JSON.stringify(declaration))).toEqual(declaration);
    }
  });

  it('declares the limit of each item type and the required button text of a plan', () => {
    const add = toolDeclarations().find((entry) => entry.name === 'add_item');
    const properties = add?.parametersJsonSchema.properties as { item: { anyOf: Variant[] } };
    const variants = properties.item.anyOf;
    const tagVariant = variants.find((entry) => Object.keys(entry.properties).join() === 'text');
    expect(tagVariant?.properties.text).toMatchObject({ maxLength: 24 });
    const planVariant = variants.find((entry) => 'buttonText' in entry.properties);
    expect(planVariant?.required).toEqual(['name', 'buttonText']);
    expect(planVariant?.properties.features).toMatchObject({ maxItems: 12 });
    expect(new Set(variants.map((entry) => entry.additionalProperties))).toEqual(new Set([false]));
  });

  it('tells the model the text limits in JSON Schema terms', () => {
    const meta = toolDeclarations().find((entry) => entry.name === 'set_meta');
    const text = JSON.stringify(meta?.parametersJsonSchema);
    expect(text).toContain('"maxLength":70');
    expect(text).toContain('"maxLength":160');
    expect(text).not.toContain('"multiline"');
  });
});

describe('refusals', () => {
  it('carry the tool name and the argument paths, never the values', () => {
    const result = apply(site, 'set_theme', { accent: 'SECRET-VALUE', sneaky_field: 'SECRET-KEY' });
    expect(result).toEqual({
      ok: false,
      code: 'ai.tool_args_invalid',
      params: { tool: 'set_theme', paths: 'accent,?' },
    });
    expect(JSON.stringify(result)).not.toContain('SECRET');
  });

  it('report the paths of the page rule that failed', () => {
    const result = apply(site, 'update_text', {
      sectionId: HERO,
      field: 'title',
      value: 'x'.repeat(121),
    });
    expect(result).toEqual({
      ok: false,
      code: 'ai.tool_rejected',
      params: { tool: 'update_text', paths: 'sections.0.content.title' },
    });
  });

  it('treat a __proto__ key from JSON as an unknown field', () => {
    const args: unknown = JSON.parse('{"title":"x","__proto__":{"polluted":true}}');
    expectRefused(site, 'set_meta', args, 'ai.tool_args_invalid');
    expect(Object.hasOwn(Object.prototype, 'polluted')).toBe(false);
    expect(apply(site, 'set_meta', args)).toMatchObject({ params: { paths: '?' } });
  });

  it('leave the site untouched by reference and by value', () => {
    expectRefused(
      site,
      'set_section_hidden',
      { sectionId: MISSING_ID, hidden: true },
      'ai.tool_target_missing',
    );
    expectRefused(site, 'set_theme', { energy: 101 }, 'ai.tool_args_invalid');
  });
});

describe('runTools', () => {
  it('applies the calls in order, each on the result of the previous one', () => {
    const before = structuredClone(site);
    const run = runTools(
      { site, rev: 7 },
      [
        { name: 'set_meta', args: { title: 'One' } },
        { name: 'set_meta', args: { description: 'Two' } },
        hide(true),
      ],
      makeContext(),
    );
    expect(run.steps.map((step) => step.ok)).toEqual([true, true, true]);
    expect(run.site.meta).toEqual({ title: 'One', description: 'Two' });
    expect(sectionIn(run.site, HERO).hidden).toBe(true);
    expect(run.rev).toBe(8);
    expect(site).toEqual(before);
    const bases = run.steps.map((step) => (step.ok ? step.patch.baseRev : -1));
    expect(bases).toEqual([7, 7, 7]);
  });

  it('records a refused step, skips it and still runs the later steps', () => {
    const run = runTools(
      { site, rev: 0 },
      [
        { name: 'set_meta', args: { title: 'Kept' } },
        { name: 'set_theme', args: { energy: 500 } },
        { name: 'nope', args: {} },
        hide(true, MISSING_ID),
        hide(true),
      ],
      makeContext(),
    );
    expect(run.steps.map((step) => (step.ok ? 'ok' : step.code))).toEqual([
      'ok',
      'ai.tool_args_invalid',
      'ai.tool_unknown',
      'ai.tool_target_missing',
      'ok',
    ]);
    expect(run.steps.map((step) => step.name)).toEqual([
      'set_meta',
      'set_theme',
      'unknown',
      'set_section_hidden',
      'set_section_hidden',
    ]);
    expect(JSON.stringify(run.steps)).not.toContain('nope');
    expect(run.site.meta.title).toBe('Kept');
    expect(run.site.theme).toEqual(site.theme);
    expect(sectionIn(run.site, HERO).hidden).toBe(true);
    expect(run.rev).toBe(1);
  });

  it('is one undo unit for the whole run', () => {
    const run = runTools(
      { site, rev: 0 },
      [
        { name: 'set_meta', args: { title: 'A' } },
        hide(true),
        { name: 'set_meta', args: { title: 'B' } },
      ],
      makeContext(),
    );
    expect(run.undoGroup).toBeDefined();
    expect(run.undoGroup).toEqual({ before: site, after: run.site });
    expect(run.undoGroup?.before).toBe(site);
    expect(run.undoGroup?.after).toBe(run.site);
    expect(run.undoGroup?.after.meta.title).toBe('B');
  });

  it('returns the same site and no undo unit when nothing was applied', () => {
    const run = runTools(
      { site, rev: 4 },
      [hide(true, MISSING_ID), { name: 'x', args: 1 }],
      makeContext(),
    );
    expect(run.site).toBe(site);
    expect(run.rev).toBe(4);
    expect(run.undoGroup).toBeUndefined();
    expect(runTools({ site, rev: 4 }, [], makeContext()).site).toBe(site);
  });

  it('runs at most 12 calls and refuses the rest', () => {
    const calls = Array.from({ length: MAX_TOOL_CALLS + 2 }, (_unused, index) =>
      hide(index % 2 === 0),
    );
    const run = runTools({ site, rev: 0 }, calls, makeContext());
    expect(MAX_TOOL_CALLS).toBe(12);
    expect(run.steps.filter((step) => step.ok)).toHaveLength(12);
    expect(run.steps.slice(12).map((step) => (step.ok ? 'ok' : step.code))).toEqual([
      'ai.tool_limit',
      'ai.tool_limit',
    ]);
    expect(run.rev).toBe(1);
    expect(sectionIn(run.site, HERO).hidden).toBe(false);
  });

  it('refuses every call past the cap even when the earlier ones were refused', () => {
    const calls = Array.from({ length: 13 }, () => hide(true, MISSING_ID));
    const run = runTools({ site, rev: 0 }, calls, makeContext());
    expect(run.steps.at(-1)).toMatchObject({ ok: false, code: 'ai.tool_limit' });
    expect(run.site).toBe(site);
  });
});

describe('commitPatch', () => {
  const patch = () => {
    const result = applyToolCall({ site, rev: 5 }, hide(true), makeContext());
    if (!result.ok) throw new Error('patch refused');
    return result.patch;
  };

  it('keeps the parsed arguments, not the raw ones', () => {
    const result = applyToolCall(
      { site, rev: 0 },
      { name: 'set_meta', args: { title: '  Padded  ' } },
      makeContext(),
    );
    expect(result).toMatchObject({ ok: true, patch: { args: { title: 'Padded' } } });
  });

  it('keeps the shape of one small patch', () => {
    expect(patch()).toMatchObject({
      baseRev: 5,
      tool: 'set_section_hidden',
      args: hide(true).args,
    });
  });

  it('applies on the revision it was made for and moves the revision by one', () => {
    const made = patch();
    expect(commitPatch({ site, rev: 5 }, made)).toEqual({ ok: true, site: made.site, rev: 6 });
  });

  it.each([4, 6])('refuses when the stored revision is %i', (rev) => {
    expect(commitPatch({ site, rev }, patch())).toEqual({
      ok: false,
      code: 'ai.stale',
      params: { tool: 'set_section_hidden' },
    });
  });

  it('refuses the second commit of the same patch', () => {
    const made = patch();
    const first = commitPatch({ site, rev: 5 }, made);
    if (!first.ok) throw new Error('first commit refused');
    expect(commitPatch({ site: first.site, rev: first.rev }, made)).toMatchObject({
      ok: false,
      code: 'ai.stale',
    });
  });
});
