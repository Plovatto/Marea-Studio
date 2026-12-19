import { createTranslator, studio, type Locale } from '@marea/i18n';
import type { Site } from '@marea/schema';
import { useLayoutEffect, useState, type RefObject } from 'react';
import type { Section } from '../../lib/sections.ts';
import { FreeFields } from './free-fields.tsx';
import { updateFree, type Free, type FreeRef } from './free-ops.ts';
import {
  freePositionText,
  freeWidthText,
  lowestTop,
  measureFree,
  renderedLeft,
  spotAt,
  stepSpot,
} from './free-place.ts';
import type { UploadImage } from './image-upload.ts';
import { InspectorHeader } from './inspector-header.tsx';
import { InspectorTabs } from './inspector-tabs.tsx';
import { Hint, PANEL } from './nav-fields.tsx';
import { keyOffset, ORIGIN } from './part-move.ts';
import type { Change } from './part-place.ts';
import { PositionBox, type NudgeKey } from './position-box.tsx';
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
}

interface Warnings {
  below: boolean;
  underMenu: boolean;
  safe: number;
}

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
  const [warnings, setWarnings] = useState<Warnings>({ below: false, underMenu: false, safe: 0 });
  useLayoutEffect(() => {
    const host = frame.current;
    const measured = host ? measureFree(host, ref, width) : null;
    const menu = host?.querySelector('header.mb-header');
    const next = {
      below: measured !== null && measured.layerHeight > 0 && element.y > lowestTop(measured),
      underMenu: Boolean(
        measured &&
        menu &&
        overlaps(measured.element.getBoundingClientRect(), menu.getBoundingClientRect()),
      ),
      safe: measured?.safe ?? 0,
    };
    setWarnings((current) =>
      current.below === next.below &&
      current.underMenu === next.underMenu &&
      current.safe === next.safe
        ? current
        : next,
    );
  }, [frame, ref, element, width]);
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
      value: renderedLeft(element.x, element.w, width, warnings.safe),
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
      selected="element"
      onSelect={() => undefined}
      tabs={[{ id: 'element', label: t(locale, 'freeTabElement'), content }]}
    />
  );
}
