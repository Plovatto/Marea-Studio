import { renderSite } from '@marea/blocks';
import type { Site } from '@marea/schema';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { defaultSite } from '../../sites/default-site.ts';
import { setBackground } from './appearance/index.ts';
import { setContent, setHidden } from './shared/index.ts';
import { setTheme } from './shared/index.ts';

afterEach(cleanup);

const base = defaultSite('Loja', 'pt-BR');
const [first, second, third] = base.sections.map((section) => section.id);

type View = Parameters<typeof renderSite>[2];

const sorted = (list: readonly (string | undefined)[]) =>
  list.map((entry) => entry ?? '').sort((a, b) => a.localeCompare(b));

function tracker() {
  const reads = new Map<string, number>();
  const tracked = new WeakSet<object>();
  const track = (section: Site['sections'][number]) => {
    if (tracked.has(section)) return section;
    const spy = <T extends object>(target: T) =>
      new Proxy(target, {
        get(object, key, receiver) {
          reads.set(section.id, (reads.get(section.id) ?? 0) + 1);
          return Reflect.get(object, key, receiver) as unknown;
        },
      });
    const watched = { ...section, content: spy(section.content), items: spy(section.items) };
    tracked.add(watched);
    return watched as typeof section;
  };
  const watch = (value: Site) => ({ ...value, sections: value.sections.map(track) });
  return { reads, watch };
}

function draw(view: View = { selectedId: null, picked: null }) {
  const { reads, watch } = tracker();
  const site = watch(base);
  const result = render(renderSite(site, 'pt-BR', view));
  return {
    site,
    redrawn: () => sorted([...reads.keys()]),
    update: (next: Site, nextView: View = view) => {
      const watchedNext = watch(next);
      reads.clear();
      act(() => {
        result.rerender(renderSite(watchedNext, 'pt-BR', nextView));
      });
    },
  };
}

describe('drawing the sections', () => {
  it('draws again only the section whose text changed', () => {
    const { site, redrawn, update } = draw();

    update(setContent(site, second ?? '', ['title'], 'Outro título'));

    expect(redrawn()).toEqual([second]);
  });

  it('draws nothing when the same site is drawn again', () => {
    const { site, redrawn, update } = draw();

    update({ ...site });

    expect(redrawn()).toEqual([]);
  });

  it('draws the section above too when the next background changes, because its divider takes that colour', () => {
    const { site, redrawn, update } = draw();

    update(setBackground(site, third ?? '', { type: 'cor', color: '#112233' }));

    expect(redrawn()).toEqual(sorted([second, third]));
  });

  it('repaints the menu when the first section background changes', () => {
    const { site, update } = draw();
    const menu = () => document.querySelector('header.mb-header')?.getAttribute('style');
    const before = menu();

    update(setBackground(site, first ?? '', { type: 'cor', color: '#112233' }));

    expect(menu()).not.toBe(before);
  });

  it('draws every section again when the theme changes', () => {
    const { site, redrawn, update } = draw();

    update(setTheme(site, 'accent', '#112233'));

    expect(redrawn()).toEqual(sorted(site.sections.map((section) => section.id)));
  });

  it('draws the other sections again when one is hidden, because buttons may point to it', () => {
    const { site, redrawn, update } = draw();

    update({
      ...site,
      sections: site.sections.map((entry, index) =>
        index === 0 ? { ...entry, hidden: true } : entry,
      ),
    });

    expect(redrawn().length).toBeGreaterThan(1);
  });

  it('draws only the changed section when a part is taken off the page', () => {
    const { site, redrawn, update } = draw();

    update(setHidden(site, first ?? '', 'titulo', true));

    expect(redrawn()).toEqual([first]);
  });

  it('draws only the two sections whose selection changed', () => {
    const { site, redrawn, update } = draw({ selectedId: first ?? null, picked: null });

    update(site, { selectedId: second ?? null, picked: null });

    expect(redrawn()).toEqual(sorted([first, second]));
  });
});
