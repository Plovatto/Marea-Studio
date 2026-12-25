import type { TaskKind, ThinkingLevel } from './models.ts';

export interface GenerationProfile {
  chain: TaskKind;
  thinking: ThinkingLevel;
  maxOutputTokens: number;
  toolMode?: 'AUTO' | 'ANY';
  seed?: number;
}

export type ModelTask =
  'create_page' | 'assist' | 'restyle' | 'own_style' | 'translate' | 'key_check' | 'panel_intent';

export const GENERATION_PROFILES: Record<ModelTask, GenerationProfile> = {
  create_page: { chain: 'heavy', thinking: 'MEDIUM', maxOutputTokens: 16_384, toolMode: 'AUTO' },
  assist: { chain: 'light', thinking: 'LOW', maxOutputTokens: 12_288, toolMode: 'AUTO' },
  restyle: { chain: 'heavy', thinking: 'MEDIUM', maxOutputTokens: 16_384, toolMode: 'AUTO' },
  own_style: { chain: 'light', thinking: 'LOW', maxOutputTokens: 4096, toolMode: 'ANY' },
  translate: { chain: 'translate', thinking: 'MINIMAL', maxOutputTokens: 16_384, seed: 1 },
  key_check: { chain: 'light', thinking: 'MINIMAL', maxOutputTokens: 1024 },
  panel_intent: { chain: 'light', thinking: 'MINIMAL', maxOutputTokens: 512, toolMode: 'ANY' },
};
