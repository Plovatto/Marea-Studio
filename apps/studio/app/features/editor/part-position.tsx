import { createTranslator, studio, type Locale } from '@marea/i18n';
import type { Offset } from '@marea/schema';
import { Field } from '@marea/ui';
import { useId, useRef, useState, type RefObject } from 'react';
import type { Section } from '../../lib/sections.ts';
import { Hint, PANEL_BUTTON } from './nav-fields.tsx';
import { activePart, partName, type PartRef } from './part-edit.ts';
import { keyOffset, ORIGIN, sameOffset, STEP } from './part-move.ts';
import {
  placePart,
  positionText,
  resetPart,
  targetOf,
  type Change,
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
  change: Change;
  announce: (message: string) => void;
}

export function PartPosition({
  locale,
  target,
  frame,
  width,
  change,
  announce,
}: Readonly<PartPositionProps>) {
  const [draft, setDraft] = useState<{ axis: Axis; text: string } | null>(null);
  const first = useRef<HTMLInputElement>(null);
  const labelId = useId();
  const hintId = useId();
  const { start } = target;
  const name = partName(locale, target.ref);

  const place = (offset: Offset) => {
    const placed = placePart({ host: frame.current, width, change }, target, offset);
    if (placed) announce(positionText(locale, placed));
  };

  const nudge = (key: (typeof NUDGES)[number]['key'], far: boolean) => {
    const next = keyOffset(start, key, far);
    if (next) place(next);
  };

  const commit = (axis: Axis) => {
    const text = draft?.axis === axis ? draft.text.trim() : '';
    setDraft(null);
    const value = Number(text);
    if (text !== '' && Number.isInteger(value)) place({ ...start, [axis]: value });
  };

  const reset = () => {
    if (resetPart({ change, announce, locale }, target, name)) first.current?.focus();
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
            className={`w-8 ${PANEL_BUTTON}`}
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
            step={STEP}
            aria-describedby={hintId}
            value={draft?.axis === axis ? draft.text : String(start[axis])}
            onChange={(event) => {
              setDraft({ axis, text: event.target.value });
            }}
            onBlur={() => {
              commit(axis);
            }}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return;
              event.preventDefault();
              commit(axis);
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
          className={`justify-self-start px-[11px] ${PANEL_BUTTON}`}
        >
          {t(locale, 'partReset')}
        </button>
      )}
    </div>
  );
}
