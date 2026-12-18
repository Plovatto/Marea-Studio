import type { Locale } from '@marea/i18n';
import { useEffect, useLayoutEffect, useState } from 'react';
import { Interactive } from './interactive.tsx';
import { translate } from './labels.ts';
import type { BlockProps } from './types.ts';

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export function timeLeft(target: string, now: number) {
  const left = Math.max(0, Date.parse(target) - now);
  return {
    left,
    days: Math.floor(left / DAY),
    hours: Math.floor(left / HOUR) % 24,
    minutes: Math.floor(left / MINUTE) % 60,
    seconds: Math.floor(left / SECOND) % 60,
  };
}

type Left = ReturnType<typeof timeLeft>;

export function spokenLeft(lang: Locale, left: Left) {
  const unit = (unit: 'day' | 'hour' | 'minute', value: number) =>
    new Intl.NumberFormat(lang, { style: 'unit', unit, unitDisplay: 'long' }).format(value);
  const parts = [unit('day', left.days), unit('hour', left.hours), unit('minute', left.minutes)];
  const time = new Intl.ListFormat(lang, { type: 'conjunction' }).format(parts);
  return translate(lang, 'countdown.left', { time });
}

interface Clock {
  opened: number;
  now: number;
}

function useClock(target: string) {
  const [clock, setClock] = useState<Clock | null>(null);
  useLayoutEffect(() => {
    const opened = Date.now();
    setClock({ opened, now: opened });
  }, []);
  const running = clock !== null && Date.parse(target) > clock.now;
  useEffect(() => {
    if (!running) return undefined;
    const timer = setTimeout(
      () => {
        setClock((current) => current && { ...current, now: Date.now() });
      },
      SECOND - (Date.now() % SECOND),
    );
    return () => {
      clearTimeout(timer);
    };
  });
  return clock;
}

const pad = (value: number) => String(value).padStart(2, '0');

function endNotice(lang: Locale, content: Readonly<{ ended: string; endText: string }>) {
  return content.ended === 'message' ? content.endText : translate(lang, 'countdown.over');
}

export function Countdown({ section, lang }: Readonly<BlockProps<'countdown'> & { lang: Locale }>) {
  const { target, ended, endText } = section.content;
  const clock = useClock(target);
  const left = clock && timeLeft(target, clock.now);
  const over = left?.left === 0;
  const endedHere = over && clock !== null && Date.parse(target) > clock.opened;
  const said = endedHere ? endNotice(lang, section.content) : '';

  const units = [
    [left?.days, 'countdown.days'],
    [left?.hours, 'countdown.hours'],
    [left?.minutes, 'countdown.minutes'],
    [left?.seconds, 'countdown.seconds'],
  ] as const;

  return (
    <Interactive section={section} said={said}>
      {over && ended === 'message' ? (
        <p className="mb-items mb-countdown-end">{endText}</p>
      ) : (
        <div
          className="mb-items mb-countdown"
          role="timer"
          aria-label={left ? spokenLeft(lang, left) : undefined}
        >
          {units.map(([value, label]) => (
            <div key={label} className="mb-count" aria-hidden="true">
              <span className="mb-count-num">{value === undefined ? '--' : pad(value)}</span>
              <span className="mb-count-unit">{translate(lang, label)}</span>
            </div>
          ))}
        </div>
      )}
    </Interactive>
  );
}
