import type { DecorationInks } from '@marea/blocks';
import { decorationArtSchema, decorationSchema, LIMITS, type DecorationNode } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { importSvg, type SvgImport } from './svg-import.ts';

const INKS: DecorationInks = {
  accent: '#FF0000',
  accent2: '#00FF00',
  page: '#0000FF',
  ink: '#000000',
};

const NS = 'xmlns="http://www.w3.org/2000/svg"';

const wrap = (body: string, attrs = 'viewBox="0 0 100 100"') => `<svg ${NS} ${attrs}>${body}</svg>`;

function imported(text: string): Extract<SvgImport, { ok: true }> {
  const result = importSvg(text, INKS);
  if (!result.ok) throw new Error(`refused: ${result.reason}`);
  return result;
}

const reasonOf = (text: string) => {
  const result = importSvg(text, INKS);
  return result.ok ? 'ok' : result.reason;
};

const tagsOf = (node: DecorationNode): string[] => [
  node.tag,
  ...(node.children ?? []).flatMap(tagsOf),
];

const attributeNames = (node: DecorationNode): string[] => [
  ...Object.keys(node.attrs),
  ...(node.children ?? []).flatMap(attributeNames),
];

describe('importing svg text in the editor', () => {
  it('turns a plain icon into the closed JSON and reports nothing dropped', () => {
    const result = imported(
      wrap(
        '<g fill="#f00" stroke="none"><path d="M0 0 L10 10" stroke-width="2"/><circle cx="5" cy="5" r="3"/></g>',
      ),
    );
    expect(result.dropped).toEqual([]);
    expect(result.art).toEqual({
      tag: 'svg',
      attrs: { viewBox: '0 0 100 100' },
      children: [
        {
          tag: 'g',
          attrs: { fill: 'accent', stroke: 'none' },
          children: [
            { tag: 'path', attrs: { d: 'M0 0 L10 10', 'stroke-width': 2 } },
            { tag: 'circle', attrs: { cx: 5, cy: 5, r: 3 } },
          ],
        },
      ],
    });
    expect(decorationArtSchema.safeParse(result.art).success).toBe(true);
  });

  it('keeps the result valid as a whole decoration', () => {
    const { art } = imported(wrap('<rect x="1" y="1" width="10" height="10" fill="#0f0"/>'));
    const entry = { id: 'deco000001', anchor: 'edge-top', size: 40, rotation: 5, opacity: 90, art };
    expect(decorationSchema.safeParse(entry).success).toBe(true);
  });

  it.each([
    ['script', '<script>alert(1)</script>'],
    [
      'foreignObject',
      '<foreignObject><div xmlns="http://www.w3.org/1999/xhtml">x</div></foreignObject>',
    ],
    ['image', '<image href="https://evil.example/a.png"/>'],
    ['use', '<use href="#a"/>'],
    ['animate', '<animate attributeName="fill" to="red"/>'],
    ['set', '<set attributeName="href" to="javascript:alert(1)"/>'],
    ['style', '<style>circle{fill:red}</style>'],
    ['text', '<text>hello</text>'],
    ['a', '<a href="https://evil.example"><circle r="1"/></a>'],
    ['filter', '<filter id="f"><feGaussianBlur stdDeviation="2"/></filter>'],
    ['mask', '<mask id="m"><circle r="1"/></mask>'],
    ['title', '<title>x</title>'],
    ['svg', '<svg viewBox="0 0 1 1"><circle r="1"/></svg>'],
  ])('drops the element %s and says so', (name, body) => {
    const result = imported(wrap(`${body}<circle r="5"/>`));
    expect(tagsOf(result.art)).toEqual(['svg', 'circle']);
    expect(result.dropped).toContainEqual({ kind: 'element', name });
  });

  it('drops a forbidden element together with everything inside it', () => {
    const result = imported(
      wrap('<a><circle r="1"/><script>x</script></a><rect width="1" height="1"/>'),
    );
    expect(tagsOf(result.art)).toEqual(['svg', 'rect']);
  });

  it('drops elements from a foreign namespace even when the name matches', () => {
    const result = imported(
      wrap('<circle xmlns="http://www.w3.org/1999/xhtml" r="5"/><circle r="5"/>'),
    );
    expect(tagsOf(result.art)).toEqual(['svg', 'circle']);
    expect(result.dropped).toHaveLength(1);
  });

  it.each([
    ['onclick', 'onclick="alert(1)"'],
    ['onload', 'onload="alert(1)"'],
    ['onmouseover', 'onmouseover="alert(1)"'],
    ['href', 'href="https://evil.example"'],
    ['xlink:href', 'xmlns:xlink="http://www.w3.org/1999/xlink" xlink:href="https://evil.example"'],
    ['style', 'style="fill:red;background:url(https://evil.example)"'],
    ['class', 'class="a"'],
    ['filter', 'filter="url(#f)"'],
    ['data-x', 'data-x="1"'],
    ['id', 'id=""'],
  ])('drops the attribute %s and says so', (name, attribute) => {
    const result = imported(wrap(`<circle r="5" ${attribute}/>`));
    expect(result.art.children?.[0]?.attrs).toEqual({ r: 5 });
    expect(result.dropped).toContainEqual({ kind: 'attribute', name });
  });

  it('drops an attribute that is allowed but holds a bad value', () => {
    const result = imported(
      wrap(
        '<circle r="5" fill="url(https://evil.example/x.svg#a)" stroke="javascript:alert(1)" stroke-width="500" opacity="2" cx="1e999" cy="12em"/>',
      ),
    );
    expect(result.art.children?.[0]?.attrs).toEqual({ r: 5 });
    expect(result.dropped.map((part) => part.name).toSorted((a, b) => a.localeCompare(b))).toEqual([
      'cx',
      'cy',
      'fill',
      'opacity',
      'stroke',
      'stroke-width',
    ]);
  });

  it('keeps no text and no comments', () => {
    const result = imported(wrap('<!-- note --><circle r="5"/>text<![CDATA[more]]>'));
    expect(JSON.stringify(result.art)).not.toContain('note');
    expect(JSON.stringify(result.art)).not.toContain('text');
    expect(JSON.stringify(result.art)).not.toContain('more');
  });

  it('never keeps a name outside the closed lists', () => {
    const result = imported(
      wrap(
        '<g onclick="x" class="c"><circle r="5" style="x" onload="x"/><path d="M0 0" id="p"/></g><script/>',
      ),
    );
    const allowed = new Set(['viewBox', 'r', 'd']);
    expect(attributeNames(result.art).every((name) => allowed.has(name))).toBe(true);
  });
});

describe('colors become theme tokens', () => {
  const fillOf = (value: string) => {
    const result = imported(wrap(`<circle r="5" fill="${value}"/>`));
    return result.art.children?.[0]?.attrs.fill;
  };

  it.each([
    ['#f00', 'accent'],
    ['#FF0000', 'accent'],
    ['#ee1111', 'accent'],
    ['#0f0', 'accent2'],
    ['#00ee00', 'accent2'],
    ['#00f', 'page'],
    ['#101010', 'ink'],
    ['black', 'ink'],
    ['rgb(10, 10, 10)', 'ink'],
    ['rgb(255 0 0)', 'accent'],
    ['currentColor', 'ink'],
    ['currentcolor', 'ink'],
    ['none', 'none'],
    ['transparent', 'none'],
  ])('maps %s to %s', (value, token) => {
    expect(fillOf(value)).toBe(token);
  });

  it.each([
    'rgb(300, 0, 0)',
    'rgba(0,0,0,0.5)',
    'hsl(0, 100%, 50%)',
    'rebeccapurple',
    '#12',
    '#12345',
    'url(#nowhere)',
  ])('drops the color %s', (value) => {
    const result = imported(wrap(`<circle r="5" fill="${value}"/>`));
    expect(result.art.children?.[0]?.attrs).toEqual({ r: 5 });
    expect(result.dropped).toContainEqual({ kind: 'attribute', name: 'fill' });
  });

  it('maps gradient stops too, and percent offsets', () => {
    const result = imported(
      wrap(
        '<defs><linearGradient id="G1" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stop-color="#f00"/><stop offset="50%" stop-color="#0f0" stop-opacity="0.5"/><stop offset="1" stop-color="#00f"/></linearGradient></defs><circle r="5" fill="url(#G1)"/>',
      ),
    );
    const gradient = result.art.children?.[0]?.children?.[0];
    expect(gradient?.attrs).toEqual({ id: 'i1', x1: 0, y1: 0, x2: 1, y2: 0 });
    expect(gradient?.children?.map((stop) => stop.attrs)).toEqual([
      { offset: 0, 'stop-color': 'accent' },
      { offset: 0.5, 'stop-color': 'accent2', 'stop-opacity': 0.5 },
      { offset: 1, 'stop-color': 'page' },
    ]);
    expect(result.art.children?.[1]?.attrs).toEqual({ r: 5, fill: 'url(#i1)' });
  });
});

describe('numbers, ids and references', () => {
  it('reads plain, px and fractional numbers and refuses other units', () => {
    const result = imported(
      wrap(
        '<circle r="5px" cx="2.5" cy=".5" stroke-width="1e1"/><rect width="3" height="4" x="5mm" y="3pt"/>',
      ),
    );
    expect(result.art.children?.[0]?.attrs).toEqual({ r: 5, cx: 2.5, cy: 0.5, 'stroke-width': 10 });
    expect(result.art.children?.[1]?.attrs).toEqual({ width: 3, height: 4 });
    expect(result.dropped.map((part) => part.name).toSorted((a, b) => a.localeCompare(b))).toEqual([
      'x',
      'y',
    ]);
  });

  it('gives short plain names to ids and rewrites every reference', () => {
    const result = imported(
      wrap(
        '<defs><clipPath id="Clip_0"><circle r="40"/></clipPath><radialGradient id="paint0_radial_1"><stop offset="0" stop-color="#f00"/></radialGradient></defs><g clip-path="url(#Clip_0)"><circle r="5" fill="url(#paint0_radial_1)"/></g>',
      ),
    );
    const [defs, group] = result.art.children ?? [];
    expect(defs?.children?.map((node) => node.attrs.id)).toEqual(['i1', 'i2']);
    expect(group?.attrs['clip-path']).toBe('url(#i1)');
    expect(group?.children?.[0]?.attrs.fill).toBe('url(#i2)');
  });

  it('drops a reference to something that is not in the drawing', () => {
    const result = imported(wrap('<circle r="5" fill="url(#missing)" clip-path="url(#missing)"/>'));
    expect(result.art.children?.[0]?.attrs).toEqual({ r: 5 });
    expect(result.dropped).toHaveLength(2);
  });

  it('drops an external gradient link', () => {
    const result = imported(
      wrap(
        '<defs><linearGradient id="a" href="https://evil.example/g.svg#b"><stop offset="0" stop-color="#f00"/></linearGradient></defs>',
      ),
    );
    expect(result.dropped).toContainEqual({ kind: 'attribute', name: 'href' });
  });
});

describe('the box of the drawing', () => {
  it('builds the view box from width and height when it is missing', () => {
    const result = imported(wrap('<circle r="5"/>', 'width="24" height="24"'));
    expect(result.art.attrs).toEqual({ viewBox: '0 0 24 24' });
    expect(result.dropped).toEqual([]);
  });

  it('keeps the view box and does not report the size attributes', () => {
    const result = imported(
      wrap('<circle r="5"/>', 'width="24px" height="24px" viewBox="0 0 48 48" version="1.1"'),
    );
    expect(result.art.attrs).toEqual({ viewBox: '0 0 48 48' });
    expect(result.dropped).toEqual([]);
  });

  it('refuses a drawing with no box at all', () => {
    expect(reasonOf(wrap('<circle r="5"/>', ''))).toBe('invalid');
    expect(reasonOf(wrap('<circle r="5"/>', 'viewBox="0 0 0 0"'))).toBe('invalid');
    expect(reasonOf(wrap('<circle r="5"/>', 'viewBox="a b c d"'))).toBe('invalid');
  });
});

describe('what cannot be imported', () => {
  it.each([
    ['broken markup', '<svg xmlns="http://www.w3.org/2000/svg"><circle r="5"></svg>'],
    ['empty text', ''],
    ['plain text', 'hello'],
    ['an unclosed tag', `<svg ${NS} viewBox="0 0 1 1">`],
  ])('answers parse for %s', (_name, text) => {
    expect(reasonOf(text)).toBe('parse');
  });

  it.each([
    ['html', '<html xmlns="http://www.w3.org/1999/xhtml"><body>x</body></html>'],
    ['svg without a namespace', '<svg viewBox="0 0 1 1"><circle r="1"/></svg>'],
    ['another root', `<g ${NS}><circle r="1"/></g>`],
    [
      'a wrong namespace',
      '<svg xmlns="http://example.com/ns" viewBox="0 0 1 1"><circle r="1"/></svg>',
    ],
  ])('answers not-svg for %s', (_name, text) => {
    expect(reasonOf(text)).toBe('not-svg');
  });

  it('refuses a source far above the limit before parsing it', () => {
    const big = wrap(`<!--${'x'.repeat(LIMITS.decorationBytes * 4)}--><circle r="5"/>`);
    expect(reasonOf(big)).toBe('invalid');
  });

  it('refuses a drawing that is too deep or too big once converted', () => {
    const deep = wrap(
      `${'<g>'.repeat(LIMITS.decorationDepth)}<circle r="1"/>${'</g>'.repeat(LIMITS.decorationDepth)}`,
    );
    expect(reasonOf(deep)).toBe('invalid');
    const many = wrap('<circle r="1"/>'.repeat(LIMITS.decorationNodes));
    expect(reasonOf(many)).toBe('invalid');
    const fits = wrap('<circle r="1"/>'.repeat(LIMITS.decorationNodes - 1));
    expect(reasonOf(fits)).toBe('ok');
  });

  it('refuses a path that is too long or malformed by dropping it and its required data', () => {
    const exact = `M0 0${' L1 1'.repeat(Math.floor((LIMITS.decorationPath - 4) / 5))}`;
    expect(exact.length).toBeLessThanOrEqual(LIMITS.decorationPath);
    expect(reasonOf(wrap(`<path d="${exact}"/>`))).toBe('ok');
    expect(reasonOf(wrap(`<path d="${exact} L1 1"/>`))).toBe('invalid');
    expect(reasonOf(wrap('<path d="M0 0 L1; alert(1)"/>'))).toBe('invalid');
  });

  it('refuses entity declarations and never throws on a hostile depth', () => {
    const bomb = `<!DOCTYPE svg [<!ENTITY a "aaaa">]><svg ${NS} viewBox="0 0 1 1"><text>&a;</text></svg>`;
    expect(reasonOf(bomb)).toBe('invalid');
    expect(reasonOf(bomb.replace('ENTITY', 'entity'))).toBe('invalid');
    const deep = wrap(`${'<g>'.repeat(800)}<circle r="1"/>${'</g>'.repeat(800)}`);
    expect(() => importSvg(deep, INKS)).not.toThrow();
    expect(reasonOf(deep)).not.toBe('ok');
  });

  it('stops reading at the depth limit without walking the rest', () => {
    const levels = LIMITS.decorationDepth - 2;
    const nested = `${'<g>'.repeat(levels)}<circle r="1"/>${'</g>'.repeat(levels)}`;
    expect(reasonOf(wrap(nested))).toBe('ok');
    expect(reasonOf(wrap(`<g>${nested}</g>`))).toBe('invalid');
  });

  it('does not execute or load anything from the text', () => {
    const marker = '__imported__';
    Object.assign(globalThis, { [marker]: false });
    importSvg(
      wrap(
        `<script>globalThis.${marker} = true</script><circle r="5" onload="globalThis.${marker} = true"/>`,
      ),
      INKS,
    );
    expect(Reflect.get(globalThis, marker)).toBe(false);
  });
});
