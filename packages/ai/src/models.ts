const GEMINI_MODELS = [
  { id: 'gemini-3.8-flash', tier: 'flash' },
  { id: 'gemini-3.5-flash-lite', tier: 'lite' },
  { id: 'gemini-3.6-flash', tier: 'flash' },
  { id: 'gemini-3.1-flash-lite', tier: 'lite' },
] as const;

type Model = (typeof GEMINI_MODELS)[number];

export type ModelId = Model['id'];

export type TaskKind = 'heavy' | 'standard' | 'light' | 'translate';

const inTier = (tier: Model['tier']) =>
  GEMINI_MODELS.filter((model) => model.tier === tier).map((model) => model.id);

export const MODEL_CHAINS: Record<TaskKind, readonly ModelId[]> = {
  heavy: inTier('flash'),
  standard: GEMINI_MODELS.map((model) => model.id),
  light: [...inTier('lite'), ...inTier('flash')],
  translate: [...inTier('lite'), ...inTier('flash')],
};

export const ATTEMPT_TIMEOUT_MS: Record<TaskKind, number> = {
  heavy: 45_000,
  standard: 20_000,
  light: 15_000,
  translate: 40_000,
};
