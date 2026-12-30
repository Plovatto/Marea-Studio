export const AI_ACTIONS = ['create_page', 'adjust'] as const;

export type AiAction = (typeof AI_ACTIONS)[number];
