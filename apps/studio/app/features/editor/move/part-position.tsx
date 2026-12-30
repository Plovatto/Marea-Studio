import { createTranslator, studio, type Locale } from '@marea/i18n';
import type { Offset } from '@marea/schema';
import { useRef, type RefObject } from 'react';
import type { Section } from '../../../lib/sections.ts';
import { PANEL_BUTTON } from '../nav/index.ts';
import { activePart, partName, type PartRef } from './part-edit.ts';
import { keyOffset, ORIGIN, sameOffset } from './part-move.ts';
import {
  placePart,
  positionText,
  resetPart,
  targetOf,
  type Change,
  type MoveTarget,
} from './part-place.ts';
import { PositionBox, type NudgeKey } from './position-box.tsx';

const t = createTranslator(studio);

const AXES = [
  { axis: 'x', label: 'partPositionX' },
  { axis: 'y', label: 'partPositionY' },
] as const;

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
  const first = useRef<HTMLInputElement>(null);
  const { start } = target;
  const name = partName(locale, target.ref);

  const place = (offset: Offset) => {
    const placed = placePart({ host: frame.current, width, change }, target, offset);
    if (placed) announce(positionText(locale, placed));
  };

  const nudge = (key: NudgeKey, far: boolean) => {
    const next = keyOffset(start, key, far);
    if (next) place(next);
  };

  const reset = () => {
    if (resetPart({ change, announce, locale }, target, name)) first.current?.focus();
  };

  return (
    <PositionBox
      locale={locale}
      title={t(locale, 'partPosition', { part: name })}
      hint={t(locale, 'partNudgeHint')}
      first={first}
      onNudge={nudge}
      fields={AXES.map(({ axis, label }) => ({
        key: axis,
        label: t(locale, label),
        value: start[axis],
        onCommit: (value: number) => {
          place({ ...start, [axis]: value });
        },
      }))}
    >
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
    </PositionBox>
  );
}
