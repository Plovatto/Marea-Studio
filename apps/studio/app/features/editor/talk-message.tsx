import type { Talk } from '@marea/ai/browser';
import { assistant, createTranslator, type Locale } from '@marea/i18n';
import { Button } from '@marea/ui';

const t = createTranslator(assistant);

const REASONS = {
  custom_code: 'reasonCustomCode',
  not_available: 'reasonNotAvailable',
  by_hand: 'reasonByHand',
  whole_page: 'reasonWholePage',
} as const satisfies Record<Extract<Talk, { kind: 'cannot_do' }>['reason'], string>;

interface TalkMessageProps {
  locale: Locale;
  talk: Talk | null;
  onPick: (option: string) => void;
}

export function TalkMessage({ locale, talk, onPick }: Readonly<TalkMessageProps>) {
  if (talk === null) return null;
  return (
    <div className="grid gap-2 rounded-lg bg-s3 p-2.5 wrap-anywhere text-ink">
      {talk.kind === 'answer_help' ? (
        <>
          <p>{talk.answer}</p>
          {talk.steps.length > 0 ? (
            <ol className="grid list-decimal gap-1 pl-5">
              {talk.steps.map((step, index) => (
                <li key={`${String(index)}-${step}`}>{step}</li>
              ))}
            </ol>
          ) : null}
        </>
      ) : null}
      {talk.kind === 'cannot_do' ? (
        <>
          <p className="font-medium">{t(locale, REASONS[talk.reason])}</p>
          <p>{talk.explanation}</p>
        </>
      ) : null}
      {talk.kind === 'ask_clarification' ? (
        <>
          <p>{talk.question}</p>
          <div role="group" aria-label={t(locale, 'optionsLabel')} className="flex flex-wrap gap-2">
            {talk.options.map((option) => (
              <Button
                key={option}
                size="sm"
                variant="secondary"
                onClick={() => {
                  onPick(option);
                }}
              >
                {option}
              </Button>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
