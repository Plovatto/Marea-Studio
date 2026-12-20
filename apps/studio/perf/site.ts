import {
  FREE_SHAPES,
  LIMITS,
  MARE_POINTERS,
  MARE_PRESETS,
  MARE_RANGES,
  MARE_STYLES,
  siteSchema,
  type Site,
} from '@marea/schema';
import { createSection, SECTION_TYPES, type Section } from '../app/lib/sections.ts';
import { defaultSite } from '../app/sites/default-site.ts';

const NOW = Date.UTC(2026, 0, 1);

const mare = {
  type: 'mare',
  preset: MARE_PRESETS[0],
  style: MARE_STYLES[0],
  colors: ['#0E6E78', '#FF7A3D', '#F6F4F0'],
  background: '#07070C',
  ...Object.fromEntries(Object.entries(MARE_RANGES).map(([key, range]) => [key, range.min])),
  pointer: MARE_POINTERS[0],
  splash: true,
  parallax: false,
  overlay: 25,
};

const freeOf = (index: number) => {
  const place = (x: number, z: number) => ({ x, y: 24, w: 120, rot: 0, z, opacity: 100 });
  const n = String(index + 1);
  const shape = FREE_SHAPES[index % FREE_SHAPES.length];
  const text = { text: 'Free text', size: 'g', font: 'titulos', weight: 'forte' };
  return [
    { ...place(2, 3), ...text, w: 300, id: `perftext${n}00`, kind: 'texto' },
    { ...place(60, 2), id: `perfstar${n}00`, kind: 'estrela', spin: true },
    { ...place(80, 1), id: `perfshape${n}00`, kind: 'forma', shape, glow: true },
  ];
};

const dress = (section: Section, index: number) => ({
  ...section,
  background: index % 10 === 5 ? mare : section.background,
  free: index % 5 === 1 ? freeOf(Math.floor(index / 5)) : section.free,
});

export function perfSite(): Site {
  const base = defaultSite('Typing benchmark', 'en');
  const sections = [...base.sections];
  for (let index = sections.length; index < LIMITS.sections; index++) {
    const type = SECTION_TYPES[index % SECTION_TYPES.length] ?? 'hero';
    sections.push(createSection(type, `perfsection${String(index).padStart(4, '0')}`, 'en', NOW));
  }
  return siteSchema.parse({ ...base, sections: sections.map(dress) });
}
