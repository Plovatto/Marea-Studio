import { LIMITS } from '@marea/schema';

const LOCAL_MINUTE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const MINUTE_MS = 60_000;

const pad = (value: number) => String(value).padStart(2, '0');

const lastMinute = new Date(Date.parse(LIMITS.countdownUntil) - MINUTE_MS).toISOString();

export const TARGET_RANGE = {
  min: LIMITS.countdownFrom.slice(0, 16),
  max: lastMinute.slice(0, 16),
  from: LIMITS.countdownFrom.slice(0, 4),
  until: lastMinute.slice(0, 4),
} as const;

export function localInput(instant: string) {
  const date = new Date(instant);
  const day = `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `${day}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function instantOf(local: string) {
  if (!LOCAL_MINUTE.test(local)) return undefined;
  const time = new Date(local).getTime();
  if (!Number.isFinite(time)) return undefined;
  const instant = new Date(time).toISOString();
  return instant >= LIMITS.countdownFrom && instant < LIMITS.countdownUntil ? instant : undefined;
}

export const editorTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
