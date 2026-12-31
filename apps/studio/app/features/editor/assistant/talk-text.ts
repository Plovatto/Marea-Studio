import type { Talk } from '@marea/ai/browser';
import { assistant, createTranslator, type Locale } from '@marea/i18n';

const t = createTranslator(assistant);

type Refusal = Extract<Talk, { kind: 'cannot_do' }>;

const REASONS = {
  custom_code: 'reasonCustomCode',
  not_available: 'reasonNotAvailable',
  by_hand: 'reasonByHand',
  whole_page: 'reasonWholePage',
} as const satisfies Record<Refusal['reason'], string>;

export const reasonText = (locale: Locale, { reason }: Refusal) => t(locale, REASONS[reason]);

export function talkText(locale: Locale, talk: Talk | null) {
  if (talk === null) return '';
  if (talk.kind === 'answer_help') return [talk.answer, ...talk.steps].join(' ');
  if (talk.kind === 'ask_clarification') return talk.question;
  return [reasonText(locale, talk), talk.explanation].join(' ');
}
