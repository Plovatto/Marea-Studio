const DECORATED_SECTIONS = 4;
const PATH_LENGTH = 2000;
const CIRCLES = 57;
const TRANSFORM = `rotate(0)${' '.repeat(112)}`;

const path = {
  tag: 'path',
  attrs: { d: `M0 0${'l1 1'.repeat((PATH_LENGTH - 4) / 4)}`, fill: 'accent', stroke: 'ink' },
};

const circle = {
  tag: 'circle',
  attrs: {
    cx: 10.5,
    cy: 20.5,
    r: 3,
    fill: 'accent',
    stroke: 'ink',
    'stroke-width': 1,
    transform: TRANSFORM,
  },
};

const decoration = (index: number) => ({
  id: `decoration${String(index).padStart(4, '0')}`,
  anchor: 'corner-tl',
  size: 30,
  rotation: 0,
  opacity: 40,
  art: {
    tag: 'svg',
    attrs: { viewBox: '0 0 100 100' },
    children: [path, ...Array.from({ length: CIRCLES }, () => circle)],
  },
});

export const withMostArt = <Site extends { sections: object[] }>(site: Site): Site => ({
  ...site,
  sections: site.sections.map((section, index) =>
    index < DECORATED_SECTIONS ? { ...section, decorations: [decoration(index)] } : section,
  ),
});

export const artOf = (site: { sections: object[] }) =>
  JSON.stringify(
    site.sections.flatMap((section) => ('decorations' in section ? [section.decorations] : [])),
  );
