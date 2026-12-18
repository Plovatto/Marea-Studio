import { renderSite } from '@marea/blocks';
import { act, cleanup, render } from '@testing-library/react';
import {
  Children,
  cloneElement,
  isValidElement,
  Profiler,
  type ProfilerOnRenderCallback,
  type ReactElement,
  type ReactNode,
} from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { defaultSite } from '../../sites/default-site.ts';
import { setContent, setHidden } from './items.ts';
import { setTheme } from './ops.ts';

afterEach(cleanup);

const site = defaultSite('Loja', 'pt-BR');
const [first, second, third] = site.sections;

type View = Parameters<typeof renderSite>[2];

function counted(
  current: typeof site,
  rendered: string[],
  view: View = { selectedId: null, picked: null },
) {
  const root = renderSite(current, 'pt-BR', view) as ReactElement<{ children: ReactNode }>;
  const onRender: ProfilerOnRenderCallback = (id) => {
    rendered.push(id);
  };
  const children = Children.map(root.props.children, (child) =>
    isValidElement(child) && typeof child.key === 'string' ? (
      <Profiler key={child.key} id={child.key} onRender={onRender}>
        {child}
      </Profiler>
    ) : (
      child
    ),
  );
  return cloneElement(root, undefined, children);
}

function draw(initial: typeof site, view?: View) {
  const rendered: string[] = [];
  const result = render(counted(initial, rendered, view));
  rendered.length = 0;
  return {
    rendered,
    update: (next: typeof site, nextView?: View) => {
      act(() => {
        result.rerender(counted(next, rendered, nextView ?? view));
      });
    },
  };
}

describe('drawing the sections', () => {
  it('draws again only the section whose text changed', () => {
    const { rendered, update } = draw(site);

    update(setContent(site, second?.id ?? '', ['title'], 'Outro título'));

    expect(rendered).toEqual([second?.id]);
  });

  it('draws nothing when the same site is drawn again', () => {
    const { rendered, update } = draw(site);

    update({ ...site });

    expect(rendered).toEqual([]);
  });

  it('draws the neighbour above too, because its divider takes the colour of the next one', () => {
    const { rendered, update } = draw(site);

    update(setContent(site, third?.id ?? '', ['title'], 'Outro título'));

    expect(new Set(rendered)).toEqual(new Set([third?.id, second?.id]));
  });

  it('draws every section again when the theme changes', () => {
    const { rendered, update } = draw(site);

    update(setTheme(site, 'accent', '#112233'));

    expect(new Set(rendered)).toEqual(new Set(site.sections.map((section) => section.id)));
  });

  it('draws the other sections again when one is hidden, because buttons may point to it', () => {
    const { rendered, update } = draw(site);

    update({ ...site, sections: site.sections.map((s, i) => (i === 0 ? { ...s, hidden: true } : s)) });

    expect(rendered.length).toBeGreaterThan(1);
  });

  it('draws only the changed section when a part is taken off the page', () => {
    const { rendered, update } = draw(site);

    update(setHidden(site, first?.id ?? '', 'titulo', true));

    expect(rendered).toEqual([first?.id]);
  });

  it('draws only the two sections whose selection changed', () => {
    const { rendered, update } = draw(site, { selectedId: first?.id ?? null, picked: null });

    update(site, { selectedId: second?.id ?? null, picked: null });

    expect(new Set(rendered)).toEqual(new Set([first?.id, second?.id]));
  });
});
