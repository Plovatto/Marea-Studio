import { createTranslator, studio, type Locale } from '@marea/i18n';
import type { Site } from '@marea/schema';
import { useEffect, useState, type RefObject } from 'react';
import type { Section } from '../../../lib/sections.ts';
import { MotionPanel } from '../appearance/animation-panel.tsx';
import { FreeFields } from './free-fields.tsx';
import {
  freeHovers,
  freeMotionOf,
  setFreeMotion,
  updateFree,
  type Free,
  type FreeRef,
  type LayerMove,
} from './free-ops.ts';
import {
  freeLayout,
  freePositionText,
  freeWidthText,
  lowestTop,
  measureFree,
  renderedLeft,
  spotAt,
  stepSpot,
} from './free-place.ts';
import type { UploadImage } from '../shared/index.ts';
import { InspectorHeader } from '../shared/index.ts';
import { InspectorTabs } from '../shared/index.ts';
import { Hint, PANEL } from '../nav/index.ts';
import { keyOffset, ORIGIN } from '../move/index.ts';
import type { Change } from '../move/index.ts';
import { PositionBox, type NudgeKey } from '../move/index.ts';
import { freeKey, placeFree, sizeFree, type FreeHost } from './use-free-edit.ts';

const t = createTranslator(studio);

const ACTION =
  'h-9 rounded-[10px] border bg-surface text-[12.5px] focus-visible:outline-2 focus-visible:outline-ink';

interface FreePanelProps {
  locale: Locale;
  site: Site;
  section: Section;
  element: Free;
  name: string;
  frame: RefObject<HTMLElement | null>;
  width: number;
  change: Change;
  onDone: () => void;
  onClose: () => void;
  announce: (message: string) => void;
  upload: UploadImage;
  onDuplicate: () => void;
  onRemove: () => void;
  onLayer: (move: LayerMove) => void;
  tab: FreeTab;
  onTab: (tab: FreeTab) => void;
  flash: (message: string) => void;
}

interface Warnings {
  below: boolean;
  underMenu: boolean;
  safe: number;
  layerWidth: number;
}

export type FreeTab = 'element' | 'animation';

const overlaps = (a: DOMRect, b: DOMRect) =>
  a.width > 0 &&
  b.height > 0 &&
  a.top < b.bottom &&
  b.top < a.bottom &&
  a.left < b.right &&
  b.left < a.right;

function useWarnings(
  frame: RefObject<HTMLElement | null>,
  ref: FreeRef,
  element: Free,
  width: number,
) {
  const [warnings, setWarnings] = useState<Warnings>({
    below: false,
    underMenu: false,
    safe: 0,
    layerWidth: width,
  });
  const layout = freeLayout(element);
  const { y } = element;
  useEffect(() => {
    const host = frame.current;
    const measure = () => {
      const measured = host ? measureFree(host, ref, width) : null;
      const menu = host?.querySelector('header.mb-header');
      const next: Warnings = {
        below: measured !== null && measured.layerHeight > 0 && y > lowestTop(measured),
        underMenu: Boolean(
          measured &&
          menu &&
          overlaps(measured.element.getBoundingClientRect(), menu.getBoundingClientRect()),
        ),
        safe: measured?.safe ?? 0,
        layerWidth: measured && measured.layerWidth > 0 ? measured.layerWidth : width,
      };
      setWarnings((current) =>
        (Object.keys(next) as (keyof Warnings)[]).every((key) => current[key] === next[key])
          ? current
          : next,
      );
      return measured;
    };
    const measured = measure();
    if (!measured) return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(measured.element);
    return () => {
      observer.disconnect();
    };
  }, [frame, ref, layout, y, width]);
  return warnings;
}

export function FreePanel({
  locale,
  site,
  section,
  element,
  name,
  frame,
  width,
  change,
  onDone,
  onClose,
  announce,
  upload,
  onDuplicate,
  onRemove,
  onLayer,
  tab,
  onTab,
  flash,
}: Readonly<FreePanelProps>) {
  const [ref] = useState<FreeRef>({ sectionId: section.id, id: element.id });
  const warnings = useWarnings(frame, ref, element, width);
  const host = (): FreeHost => ({ host: frame.current, width, change });

  const place = (pick: Parameters<typeof placeFree>[2]) => {
    const placed = placeFree(host(), ref, pick);
    if (placed) announce(freePositionText(locale, placed));
  };

  const nudge = (key: NudgeKey, far: boolean) => {
    const step = keyOffset(ORIGIN, key, far);
    if (!step) return;
    place((measured) => stepSpot(measured, step));
  };

  const fields = [
    {
      key: 'x',
      label: t(locale, 'partPositionX'),
      value: renderedLeft(element.x, element.w, warnings.layerWidth, warnings.safe),
      onCommit: (value: number) => {
        place((measured) => ({ x: spotAt(measured, value, measured.top).x }));
      },
    },
    {
      key: 'y',
      label: t(locale, 'partPositionY'),
      value: element.y,
      onCommit: (value: number) => {
        place((measured) => ({ y: spotAt(measured, measured.left, value + measured.safe).y }));
      },
    },
    {
      key: 'w',
      label: t(locale, 'freeWidth'),
      value: element.w,
      onCommit: (value: number) => {
        const sized = sizeFree(host(), ref, value);
        if (sized !== undefined) announce(freeWidthText(locale, sized));
      },
    },
  ];

  const content = (
    <div className={PANEL}>
      <PositionBox
        locale={locale}
        title={t(locale, 'freePlace')}
        hint={t(locale, 'freeNudgeHint')}
        fields={fields}
        onNudge={nudge}
      />
      {warnings.below ? <Hint>{t(locale, 'freeBelowEnd')}</Hint> : null}
      {warnings.underMenu ? <Hint>{t(locale, 'freeUnderMenu')}</Hint> : null}
      <FreeFields
        locale={locale}
        site={site}
        element={element}
        set={(patch) => {
          change((current) => updateFree(current, ref, patch));
        }}
        type={(patch, field) => {
          change((current) => updateFree(current, ref, patch), freeKey(ref, field));
        }}
        onDone={onDone}
        upload={upload}
        announce={announce}
      />
      <div className="grid grid-cols-[repeat(auto-fill,minmax(96px,1fr))] gap-1.5">
        <button
          type="button"
          aria-keyshortcuts="Control+] Meta+]"
          onClick={() => {
            onLayer('front');
          }}
          className={`border-line ${ACTION}`}
        >
          {t(locale, 'freeFront')}
        </button>
        <button
          type="button"
          aria-keyshortcuts="Control+[ Meta+["
          onClick={() => {
            onLayer('back');
          }}
          className={`border-line ${ACTION}`}
        >
          {t(locale, 'freeBack')}
        </button>
        <button type="button" onClick={onDuplicate} className={`border-line ${ACTION}`}>
          {t(locale, 'freeDuplicate')}
        </button>
        <button
          type="button"
          aria-label={t(locale, 'freeRemoveNamed', { name })}
          onClick={onRemove}
          className={`border-er/45 text-er ${ACTION}`}
        >
          {t(locale, 'freeRemove')}
        </button>
      </div>
      <p className="text-xs leading-normal text-muted">{t(locale, 'freeDragHint')}</p>
    </div>
  );

  return (
    <InspectorTabs
      header={
        <InspectorHeader
          kicker={t(locale, 'freeKicker')}
          title={name}
          closeLabel={t(locale, 'navClose')}
          onClose={onClose}
        />
      }
      label={t(locale, 'freePanels')}
      selected={tab}
      onSelect={(id) => {
        onTab(id === 'animation' ? 'animation' : 'element');
      }}
      tabs={[
        { id: 'element', label: t(locale, 'freeTabElement'), content },
        {
          id: 'animation',
          label: t(locale, 'sectionTabAnimation'),
          content: (
            <MotionPanel
              locale={locale}
              sectionId={section.id}
              target={{
                key: freeKey(ref, 'animation'),
                value: element.kind,
                label: name,
                options: [{ value: element.kind, label: name }],
                onPick: () => undefined,
                current: freeMotionOf(element),
                hovers: freeHovers(element.kind),
                write: (current, value) => setFreeMotion(current, ref, value),
              }}
              change={change}
              onDone={onDone}
              flash={flash}
              announce={announce}
              shared={false}
              note={t(locale, 'freeMotionReduced')}
              comboNote={t(locale, 'freeCombosNote')}
            />
          ),
        },
      ]}
    />
  );
}
