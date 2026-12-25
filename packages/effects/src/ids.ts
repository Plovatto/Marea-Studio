export const EFFECT_CATEGORIES = ['surface', 'background', 'button', 'title'] as const;

export const EFFECT_INTENSITIES = ['soft', 'medium', 'strong'] as const;

export const SURFACE_IDS = [
  'glass-clear',
  'glass-dark',
  'glass-tint',
  'glass-pill',
  'soft-float',
  'paper',
  'clay',
  'neumorph-light',
  'outline-bold',
  'brutalist',
  'duo-edge',
  'neon-edge',
  'holo',
  'inset-engraved',
] as const;

export const BACKGROUND_IDS = [
  'aurora',
  'mesh-soft',
  'mesh-night',
  'sunset',
  'ocean',
  'purple-pink',
  'candy',
  'forest',
  'desert',
  'mono-ink',
  'spotlight',
  'stripes-soft',
  'sky-day',
] as const;

export const BUTTON_IDS = [
  'btn-neon',
  'btn-glass',
  'btn-gradient',
  'btn-solid-soft',
  'btn-outline-hard',
  'btn-sheen',
  'btn-ghost',
  'btn-3d',
  'btn-pill',
] as const;

export const TITLE_IDS = [
  'title-underline',
  'title-highlight',
  'title-glow',
  'title-shadow-hard',
  'title-badge',
] as const;

export const EFFECT_IDS = [...SURFACE_IDS, ...BACKGROUND_IDS, ...BUTTON_IDS, ...TITLE_IDS] as const;

export type EffectCategory = (typeof EFFECT_CATEGORIES)[number];
export type EffectIntensity = (typeof EFFECT_INTENSITIES)[number];
export type EffectId = (typeof EFFECT_IDS)[number];
export type SurfaceId = (typeof SURFACE_IDS)[number];
export type BackgroundId = (typeof BACKGROUND_IDS)[number];
export type ButtonId = (typeof BUTTON_IDS)[number];
export type TitleId = (typeof TITLE_IDS)[number];
