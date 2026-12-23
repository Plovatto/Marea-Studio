import { OWN_STYLE_TOOL } from '../own-style.ts';
import type { ToolCall } from '../tools/types.ts';
import type { Talk } from './schemas.ts';

export const INTENTS = [
  'create_site',
  'edit_site',
  'ask_help',
  'create_custom_style',
  'unsupported',
  'needs_clarification',
] as const;

export type Intent = (typeof INTENTS)[number];

const TALK_INTENTS: Record<Talk['kind'], Intent> = {
  answer_help: 'ask_help',
  ask_clarification: 'needs_clarification',
  cannot_do: 'unsupported',
};

export function intentOf(answer: { calls: readonly ToolCall[]; talk: Talk | null }): Intent {
  const { calls, talk } = answer;
  if (calls.length > 0) {
    const onlyStyles = calls.every((call) => call.name === OWN_STYLE_TOOL);
    return onlyStyles ? 'create_custom_style' : 'edit_site';
  }
  if (talk === null) return 'ask_help';
  const wholePage = talk.kind === 'cannot_do' && talk.reason === 'whole_page';
  return wholePage ? 'create_site' : TALK_INTENTS[talk.kind];
}
