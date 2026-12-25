const BURST = 30;
const REFILL_PER_MS = 30 / 60_000;
const MAX_ENTRIES = 2000;

interface Bucket {
  tokens: number;
  at: number;
}

function remember<Value>(map: Map<string, Value>, key: string, value: Value) {
  map.delete(key);
  map.set(key, value);
  const oldest = map.keys().next();
  if (map.size > MAX_ENTRIES && !oldest.done) map.delete(oldest.value);
}

export type ClosedBy = 'site' | 'product';

export function createBrake() {
  const buckets = new Map<string, Bucket>();
  const closed = new Map<string, string>();

  return {
    allow(siteId: string, source: string, now: number): boolean {
      const key = `${siteId}|${source}`;
      const known = buckets.get(key);
      const tokens = known
        ? Math.min(BURST, known.tokens + (now - known.at) * REFILL_PER_MS)
        : BURST;
      if (tokens < 1) {
        remember(buckets, key, { tokens, at: now });
        return false;
      }
      remember(buckets, key, { tokens: tokens - 1, at: now });
      return true;
    },
    isClosed(siteId: string, day: string): boolean {
      return closed.get(siteId) === day || closed.get('product') === day;
    },
    close(siteId: string, by: ClosedBy, day: string) {
      remember(closed, by === 'product' ? 'product' : siteId, day);
    },
    size: () => buckets.size + closed.size,
  };
}

export type Brake = ReturnType<typeof createBrake>;

export const sharedBrake: Brake = createBrake();
