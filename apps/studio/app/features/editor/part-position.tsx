import { createTranslator, studio, type Locale } from '@marea/i18n';
import type { Offset } from '@marea/schema';
import { Field } from '@marea/ui';
import { useId, useRef, useState, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import type { Section } from '../../lib/sections.ts';
import { setOffset } from './items.ts';
import { Hint } from './nav-fields.tsx';
import { activePart, partName, type PartRef } from './part-edit.ts';
import { keyOffset, ORIGIN, sameOffset, STEP } from './part-move.ts';
import {
  placeKey,
  placePart,
  positionText,
  targetOf,
  type Apply,
  type MoveTarget,
} from './part-place.ts';

const t = createTranslator(studio);

const NUDGES = [
  { key: 'ArrowLeft', label: 'partNudgeLeft', icon: '←' },
  { key: 'ArrowUp', label: 'partNudgeUp', icon: '↑' },
  { key: 'ArrowDown', label: 'partNudgeDown', icon: '↓' },
  { key: 'ArrowRight', label: 'partNudgeRight', icon: '→' },
] as const;

const AXES = [
  { axis: 'x', label: 'partPositionX' },
  { axis: 'y', label: 'partPositionY' },
] as const;

type Axis = (typeof AXES)[number]['axis'];

const CONTROL =
  'h-8 rounded-[9px] border border-line bg-surface text-xs font-medium focus-visible:outline-2 focus-visible:outline-ink';

export interface Placing {
  target: MoveTarget;
  frame: RefObject<HTMLElement | null>;
  width: number;
}

export function placingOf(
  section: Section | undefined,
  picked: PartRef | null,
  frame: Placing['frame'],
  width: number,
): Placing | undefined {
  const target = targetOf(section, activePart(picked, section));
  return target ? { target, frame, width } : undefined;
}

interface PartPositionProps extends Placing {
  locale: Locale;
  change: Apply;
  onDone: () => void;
  announce: (message: string) => void;
}

export function PartPosition({
  locale,
  target,
  frame,
  width,
  change,
  onDone,
  announce,
}: Readonly<PartPositionProps>) {
  const [draft, setDraft] = useState<{ axis: Axis; text: string } | null>(null);
  const before = useRef<Offset>(ORIGIN);
  const first = useRef<HTMLInputElement>(null);
  const labelId = useId();
  const hintId = useId();
  const { start } = target;
  const name = partName(locale, target.ref);
  const place = (offset: Offset, editing?: string) =>
    placePart({ host: frame.current, width, change }, target, offset, editing);

  const nudge = (key: (typeof NUDGES)[number]['key'], far: boolean) => {
    const next = keyOffset(start, key, far);
    const placed = next ? place(next) : undefined;
    if (placed) announce(positionText(locale, placed));
  };

  const type = (axis: Axis, text: string) => {
    setDraft({ axis, text });
    const value = Number(text);
    if (text.trim() === '' || !Number.isInteger(value)) return;
    place({ ...start, [axis]: value }, placeKey(target));
  };

  const settle = () => {
    setDraft(null);
    onDone();
    if (!sameOffset(before.current, start)) announce(positionText(locale, start));
    before.current = start;
  };

  const reset = () => {
    flushSync(() => {
      change((site) => setOffset(site, target.ref.sectionId, target.part, ORIGIN));
    });
    announce(t(locale, 'partResetDone', { part: name }));
    first.current?.focus();
  };

  return (
    <div
      role="group"
      aria-labelledby={labelId}
      className="grid min-w-0 gap-2.5 rounded-xl bg-s2 p-3"
    >
      <span id={labelId} className="text-[12.5px] font-semibold">
        {t(locale, 'partPosition', { part: name })}
      </span>
      <div className="flex flex-wrap gap-1.5">
        {NUDGES.map(({ key, label, icon }) => (
          <button
            key={key}
            type="button"
            aria-label={t(locale, label)}
            aria-describedby={hintId}
            title={t(locale, label)}
            onClick={(event) => {
              nudge(key, event.shiftKey);
            }}
            className={`w-8 ${CONTROL}`}
          >
            <span aria-hidden="true">{icon}</span>
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {AXES.map(({ axis, label }) => (
          <Field
            key={axis}
            ref={axis === 'x' ? first : undefined}
            label={t(locale, label)}
            type="number"
            inputMode="numeric"
            step={STEP}
            value={draft?.axis === axis ? draft.text : String(start[axis])}
            onFocus={() => {
              before.current = start;
            }}
            onChange={(event) => {
              type(axis, event.target.value);
            }}
            onBlur={settle}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return;
              event.preventDefault();
              settle();
            }}
          />
        ))}
      </div>
      <Hint id={hintId}>{t(locale, 'partNudgeHint')}</Hint>
      {sameOffset(start, ORIGIN) ? null : (
        <button
          type="button"
          aria-label={t(locale, 'partResetNamed', { part: name })}
          onClick={reset}
          className={`justify-self-start px-[11px] ${CONTROL}`}
        >
          {t(locale, 'partReset')}
        </button>
      )}
    </div>
  );
}
