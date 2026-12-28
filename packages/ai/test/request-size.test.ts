import { CUSTOM_STYLE_KINDS, LIMITS, type Site } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import {
  assist,
  toolDeclarations,
  type ModelCaller,
  type ModelRequest,
  type Part,
} from '../src/index.ts';
import { ownKeyStore } from '../src/store.ts';
import { callTools, reply } from '../src/testing.ts';
import { assistToolDeclarations } from '../src/tools/registry.ts';
import {
  buildSection,
  fixtureSite,
  fullSite,
  siteWith,
  withFullCatalogs,
} from './tools-fixture.ts';

const CHARS_PER_TOKEN = 4;
const TALK_TOOLS = 3;

const tokensOf = (chars: number) => Math.ceil(chars / CHARS_PER_TOKEN);

const textOf = (parts: readonly Part[]) =>
  parts.reduce((total, part) => total + ('text' in part ? part.text.length : 0), 0);

function sizeOf(request: ModelRequest | undefined) {
  if (!request) throw new Error('the model was not called');
  const system = request.system.length;
  const tools = JSON.stringify(request.tools).length;
  const context = request.contents.reduce((total, one) => total + textOf(one.parts), 0);
  return {
    system,
    tools,
    context,
    toolCount: request.tools.length,
    tokens: tokensOf(system + tools + context),
  };
}

async function requestFor(site: Site, answer: Awaited<ReturnType<ModelCaller>>) {
  const requests: ModelRequest[] = [];
  const call: ModelCaller = (_model, request) => {
    requests.push(request);
    return Promise.resolve(answer);
  };
  await assist({
    site,
    message: 'Change the title',
    locale: 'en',
    call,
    store: ownKeyStore,
  });
  return requests;
}

const namesOf = (request: ModelRequest | undefined) => request?.tools.map((tool) => tool.name);

const ALL_TOOLS = toolDeclarations().map((tool) => tool.name);

describe('size of the assistant request', () => {
  it('counts the parts of a request for a page at the section limit', async () => {
    const [request] = await requestFor(fullSite(LIMITS.sections), reply('Done'));

    const size = sizeOf(request);

    expect(size.system).toBeGreaterThan(30_000);
    expect(size.context).toBeGreaterThan(10_000);
    expect(size.toolCount).toBe(ALL_TOOLS.length - 1 + TALK_TOOLS);
    expect(size.tokens).toBeLessThanOrEqual(17_500);
  });

  it('sends fewer tool declarations than the full list when a tool cannot work', async () => {
    const [full] = await requestFor(fullSite(LIMITS.sections - 1), reply('Done'));
    const [limited] = await requestFor(fullSite(LIMITS.sections), reply('Done'));

    expect(namesOf(full)).toContain('add_section');
    expect(namesOf(limited)).not.toContain('add_section');
    expect(sizeOf(limited).tools).toBeLessThan(sizeOf(full).tools);
  });

  it('keeps the same system text for every page', async () => {
    const [empty] = await requestFor(siteWith([]), reply('Done'));
    const [large] = await requestFor(fullSite(LIMITS.sections), reply('Done'));

    expect(empty?.system).toBe(large?.system);
  });
});

describe('tools sent with the assistant request', () => {
  it('sends every tool for an ordinary page', () => {
    expect(assistToolDeclarations(fixtureSite()).map((tool) => tool.name)).toEqual(ALL_TOOLS);
  });

  it('sends only the tools that need no section for an empty page', () => {
    expect(assistToolDeclarations(siteWith([])).map((tool) => tool.name)).toEqual([
      'set_theme',
      'set_meta',
      'add_section',
      'create_custom_style',
    ]);
  });

  it('leaves out move_section until there are two sections', () => {
    const one = siteWith([buildSection('hero', 'only000001')]);

    expect(assistToolDeclarations(one).map((tool) => tool.name)).not.toContain('move_section');
    expect(assistToolDeclarations(fixtureSite()).map((tool) => tool.name)).toContain(
      'move_section',
    );
  });

  it('leaves out add_section only at the section limit', () => {
    const below = assistToolDeclarations(fullSite(LIMITS.sections - 1));
    const at = assistToolDeclarations(fullSite(LIMITS.sections));

    expect(below.map((tool) => tool.name)).toContain('add_section');
    expect(at.map((tool) => tool.name)).not.toContain('add_section');
  });

  it('leaves out create_custom_style only when every catalog is full', () => {
    const base = fixtureSite();
    const names = (site: Site) => assistToolDeclarations(site).map((tool) => tool.name);

    expect(names(withFullCatalogs(base, ['buttons', 'cards']))).toContain('create_custom_style');
    expect(names(withFullCatalogs(base, CUSTOM_STYLE_KINDS))).not.toContain('create_custom_style');
  });

  it('only ever offers tools that exist', () => {
    const names = new Set(ALL_TOOLS);

    for (const site of [siteWith([]), fixtureSite(), fullSite(LIMITS.sections)]) {
      expect(assistToolDeclarations(site).every((tool) => names.has(tool.name))).toBe(true);
    }
  });

  it('still validates a call to a tool that was not offered', async () => {
    const bad = callTools({ name: 'add_section', args: { type: 'not_a_type' } });

    const requests = await requestFor(fullSite(LIMITS.sections), bad);

    expect(namesOf(requests[0])).not.toContain('add_section');
    expect(requests).toHaveLength(2);
    expect(requests[1]?.system).toContain('<repair>');
  });
});
