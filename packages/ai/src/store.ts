import type { ModelId } from './models.ts';

export interface ExhaustionStore {
  isExhausted(model: ModelId, now: number): Promise<boolean>;
  markExhausted(model: ModelId, until: number, now: number): Promise<void>;
}

export interface MarkerKv {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options: { expiration: number }): Promise<void>;
}

const KV_MIN_LIFETIME_MS = 60_000;
const isolateMemo = new Map<ModelId, number>();
const markerKey = (model: ModelId) => `ai:exhausted:${model}`;

export const ownKeyStore: ExhaustionStore = {
  isExhausted: () => Promise.resolve(false),
  markExhausted: () => Promise.resolve(),
};

const nameOf = (error: unknown) => (error instanceof Error ? error.name : 'unknown');

export function kvExhaustionStore(kv: MarkerKv, memo = isolateMemo): ExhaustionStore {
  return {
    async isExhausted(model, now) {
      if ((memo.get(model) ?? 0) > now) return true;
      let stored: string | null;
      try {
        stored = await kv.get(markerKey(model));
      } catch (error) {
        console.warn('ai marker not read', model, nameOf(error));
        return false;
      }
      const until = Number(stored);
      if (!Number.isSafeInteger(until) || until <= now) return false;
      memo.set(model, until);
      return true;
    },
    async markExhausted(model, until, now) {
      if ((memo.get(model) ?? 0) >= until) return;
      memo.set(model, until);
      if (until - now < KV_MIN_LIFETIME_MS) return;
      try {
        await kv.put(markerKey(model), String(until), { expiration: Math.ceil(until / 1000) });
      } catch (error) {
        console.warn('ai marker not saved', model, nameOf(error));
      }
    },
  };
}
