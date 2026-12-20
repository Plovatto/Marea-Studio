const DAY_MS = 86_400_000;

const pacific = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Los_Angeles',
  hourCycle: 'h23',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  second: 'numeric',
});

function pacificWallClock(at: number): number {
  const parts = Object.fromEntries(
    pacific.formatToParts(at).map((part) => [part.type, Number(part.value)]),
  );
  return Date.UTC(
    parts.year ?? 0,
    (parts.month ?? 1) - 1,
    parts.day ?? 1,
    parts.hour ?? 0,
    parts.minute ?? 0,
    parts.second ?? 0,
  );
}

const offsetAt = (at: number) => pacificWallClock(at) - Math.floor(at / 1000) * 1000;

export function nextQuotaReset(now: number): number {
  const wall = pacificWallClock(now);
  const nextMidnight = wall - (wall % DAY_MS) + DAY_MS;
  const guess = nextMidnight - offsetAt(now);
  return nextMidnight - offsetAt(guess);
}

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const isoDay = (at: number) => new Date(at).toISOString().slice(0, 10);

export function quotaDay(now: number): string {
  return isoDay(pacificWallClock(now));
}

export function previousQuotaDay(day: string): string {
  const parsed = Date.parse(day);
  if (!DAY_PATTERN.test(day) || Number.isNaN(parsed) || isoDay(parsed) !== day) {
    throw new RangeError('invalid quota day');
  }
  return isoDay(parsed - DAY_MS);
}
