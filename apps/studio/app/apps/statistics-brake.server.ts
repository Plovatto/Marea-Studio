import { LIMITS } from '@marea/schema';

const MAX_ENTRIES = 2000;

interface Refill {
  burst: number;
  perMs: number;
}

const PER_SITE: Refill = { burst: 30, perMs: 30 / 60_000 };
const ACROSS_SITES: Refill = { burst: 90, perMs: 90 / 60_000 };

interface Bucket {
  tokens: number;
  at: number;
}

interface DayCount {
  day: string;
  count: number;
}

function remember<Value>(map: Map<string, Value>, key: string, value: Value) {
  map.delete(key);
  map.set(key, value);
  const oldest = map.keys().next();
  if (map.size > MAX_ENTRIES && !oldest.done) map.delete(oldest.value);
}

function take(buckets: Map<string, Bucket>, key: string, rate: Refill, now: number): boolean {
  const known = buckets.get(key);
  const tokens = known
    ? Math.min(rate.burst, known.tokens + (now - known.at) * rate.perMs)
    : rate.burst;
  if (tokens < 1) {
    remember(buckets, key, { tokens, at: now });
    return false;
  }
  remember(buckets, key, { tokens: tokens - 1, at: now });
  return true;
}

export type ClosedBy = 'site' | 'product';

export function createBrake() {
  const buckets = new Map<string, Bucket>();
  const sources = new Map<string, Bucket>();
  const closed = new Map<string, string>();
  const days = new Map<string, DayCount>();
  const blocked = new Map<string, string>();

  return {
    allow(siteId: string, source: string, now: number): boolean {
      return take(buckets, `${siteId}|${source}`, PER_SITE, now);
    },
    allowAcrossSites(source: string, now: number): boolean {
      return take(sources, source, ACROSS_SITES, now);
    },
    pastFreeDay(source: string, day: string): boolean {
      const known = days.get(source);
      const count = (known?.day === day ? known.count : 0) + 1;
      remember(days, source, { day, count });
      return count > LIMITS.statisticsPerIpFreePerDay;
    },
    isSourceClosed(key: string, day: string): boolean {
      return blocked.get(key) === day;
    },
    closeSource(key: string, day: string) {
      remember(blocked, key, day);
    },
    isClosed(siteId: string, day: string): boolean {
      return closed.get(siteId) === day || closed.get('product') === day;
    },
    close(siteId: string, by: ClosedBy, day: string) {
      remember(closed, by === 'product' ? 'product' : siteId, day);
    },
    size: () => buckets.size + sources.size + closed.size + days.size + blocked.size,
  };
}

export type Brake = ReturnType<typeof createBrake>;

export const sharedBrake: Brake = createBrake();
