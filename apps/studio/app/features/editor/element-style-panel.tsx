import { coversSection } from '@marea/blocks';
import type { Locale } from '@marea/i18n';
import { LIMITS, STYLE_TARGETS, type Site, type StyleTarget } from '@marea/schema';
import { Select } from '@marea/ui';
import { useState, type ReactNode } from 'react';
import type { Section } from '../../lib/sections.ts';
import { AccordionGroup } from './accordion-group.tsx';
import { SUB_BUTTON, tStyle, type StyleEditor } from './element-style-controls.tsx';
import { BorderGroup, GlassGroup, ShadowGroup } from './element-style-effects.tsx';
import { FillGroup } from './element-style-fill-group.tsx';
import { FEATURES, radiusBounds } from './element-style-limits.ts';
import { MotionGroup } from './element-style-motion.tsx';
import { CornersGroup, LookGroup, MoveGroup } from './element-style-shape.tsx';
import { nextStyle, sameStyle, setElementStyle, type StyleUpdate } from './element-style.ts';
import { PANEL } from './nav-fields.tsx';
import type { Change } from './part-place.ts';

const PART_KEYS = {
  section: 'partSection',
  background: 'partBackground',
  card: 'partCard',
  button: 'partButton',
  title: 'partTitle',
  image: 'partImage',
} as const satisfies Record<StyleTarget, string>;

type GroupId = 'fill' | 'glass' | 'shadows' | 'border' | 'corners' | 'look' | 'move' | 'motion';

const GROUP_KEYS = {
  fill: 'groupFill',
  glass: 'groupGlass',
  shadows: 'groupShadows',
  border: 'groupBorder',
  corners: 'groupCorners',
  look: 'groupLook',
  move: 'groupMove',
  motion: 'groupMotion',
} as const satisfies Record<GroupId, string>;

const FIRST_OPEN: GroupId = 'fill';

const has = (target: StyleTarget, group: GroupId) => {
  if (group === 'corners') return radiusBounds(target) !== undefined;
  return group === 'move' ? FEATURES[target].transform !== 'none' : true;
};

interface ElementStylePanelProps {
  locale: Locale;
  theme: Site['theme'];
  section: Section;
  glassFull: boolean;
  change: Change;
  onDone: () => void;
}

export function ElementStylePanel({
  locale,
  theme,
  section,
  glassFull,
  change,
  onDone,
}: Readonly<ElementStylePanelProps>) {
  const [target, setTarget] = useState<StyleTarget>('section');
  const [open, setOpen] = useState<ReadonlySet<GroupId>>(new Set([FIRST_OPEN]));
  const [rejected, setRejected] = useState(false);
  const style = section.style?.[target] ?? {};

  const edit = (update: StyleUpdate, editing?: string) => {
    const next = nextStyle(section, target, update);
    if (!next.ok) {
      setRejected(true);
      return;
    }
    if (sameStyle(next.style, section.style)) return;
    setRejected(!change((site) => setElementStyle(site, section.id, target, update), editing));
  };

  const editor: StyleEditor = { locale, target, style, sheet: section.style, edit, done: onDone };

  const groups: Record<GroupId, ReactNode> = {
    fill: <FillGroup editor={editor} theme={theme} />,
    glass: <GlassGroup editor={editor} />,
    shadows: <ShadowGroup editor={editor} />,
    border: <BorderGroup editor={editor} />,
    corners: <CornersGroup editor={editor} />,
    look: <LookGroup editor={editor} />,
    move: <MoveGroup editor={editor} />,
    motion: <MotionGroup editor={editor} />,
  };

  const toggle = (group: GroupId) => {
    setOpen((current) => {
      const next = new Set(current);
      if (!next.delete(group)) next.add(group);
      return next;
    });
  };

  const hidden =
    target === 'section' &&
    coversSection(section) &&
    (style.background !== undefined || style.glass !== undefined);
  const glassHere = STYLE_TARGETS.some((part) => section.style?.[part]?.glass !== undefined);

  return (
    <div className={PANEL} onBlur={onDone}>
      <p className="text-xs leading-[1.45] text-muted">{tStyle(locale, 'intro')}</p>
      <Select<StyleTarget>
        label={tStyle(locale, 'partLabel')}
        value={target}
        options={STYLE_TARGETS.map((part) => ({
          value: part,
          label: tStyle(locale, PART_KEYS[part]),
        }))}
        onChange={(part) => {
          setTarget(part);
          setRejected(false);
        }}
      />
      <p className="-mt-2 text-xs text-muted">{tStyle(locale, 'partHint')}</p>
      <div role="status" className="grid gap-2 empty:hidden">
        {rejected ? <p className="text-xs font-semibold">{tStyle(locale, 'rejected')}</p> : null}
        {hidden ? <p className="text-xs text-muted">{tStyle(locale, 'coveredHint')}</p> : null}
        {glassFull && glassHere ? (
          <p className="text-xs text-muted">
            {tStyle(locale, 'glassFull', { max: LIMITS.glassElements })}
          </p>
        ) : null}
      </div>
      {(Object.keys(GROUP_KEYS) as GroupId[])
        .filter((group) => has(target, group))
        .map((group) => (
          <AccordionGroup
            key={`${target}-${group}`}
            title={tStyle(locale, GROUP_KEYS[group])}
            open={open.has(group)}
            onToggle={() => {
              toggle(group);
            }}
          >
            {groups[group]}
          </AccordionGroup>
        ))}
      <button
        type="button"
        className={SUB_BUTTON}
        disabled={section.style?.[target] === undefined}
        onClick={() => {
          edit(() => ({}));
        }}
      >
        {tStyle(locale, 'clear')}
      </button>
    </div>
  );
}
