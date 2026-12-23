import { createTranslator, LOCALE_NAMES, translation, type Locale } from '@marea/i18n';
import { LIMITS, type Language } from '@marea/schema';
import { Button } from '@marea/ui';
import { useId, useState } from 'react';
import type { FieldRow, FieldState } from './translation-model.ts';

const t = createTranslator(translation);

const STATE_LABELS = {
  pending: 'fieldPending',
  translated: 'fieldTranslated',
  manual: 'fieldManual',
  reviewed: 'fieldReviewed',
  stale: 'fieldStale',
} as const satisfies Record<FieldState, string>;

export interface ReviewActions {
  onEdit: (language: Language, id: string, text: string) => void;
  onStillValid: (language: Language, id: string) => void;
  onDiscard: (language: Language, id: string) => void;
  onReviewAll: (language: Language) => void;
}

interface RowProps {
  locale: Locale;
  language: Language;
  row: FieldRow;
  actions: ReviewActions;
}

function RowEditor({ locale, language, row, actions }: Readonly<RowProps>) {
  const id = useId();
  const [draft, setDraft] = useState(row.entry?.text ?? '');
  const max = row.kind === 'line' ? LIMITS.text : LIMITS.translationText;
  const label = t(locale, 'translation', { language: LOCALE_NAMES[language] });
  const shared = {
    id,
    value: draft,
    maxLength: max,
    'aria-describedby': `${id}-source`,
    className: 'w-full rounded-lg border border-line bg-surface p-2',
    onChange: (event: { target: { value: string } }) => {
      setDraft(event.target.value);
    },
  };
  const changed = draft.trim() !== '' && draft !== (row.entry?.text ?? '');
  return (
    <li className="grid gap-2 rounded-lg border border-line p-3">
      <p id={`${id}-source`}>
        <span className="font-semibold">{t(locale, 'original')}: </span>
        {row.source}
      </p>
      <p role="status" className="text-muted">
        {t(locale, STATE_LABELS[row.state])}
      </p>
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      {row.kind === 'line' ? <input type="text" {...shared} /> : <textarea rows={3} {...shared} />}
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          disabled={!changed}
          onClick={() => {
            actions.onEdit(language, row.id, draft);
          }}
        >
          {t(locale, 'save')}
        </Button>
        {row.state === 'stale' ? (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              actions.onStillValid(language, row.id);
            }}
          >
            {t(locale, 'stillValid')}
          </Button>
        ) : null}
        {row.entry ? (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              actions.onDiscard(language, row.id);
            }}
          >
            {t(locale, 'discard')}
          </Button>
        ) : null}
      </div>
    </li>
  );
}

interface ReviewProps {
  locale: Locale;
  language: Language;
  rows: readonly FieldRow[];
  actions: ReviewActions;
}

export function TranslationReview({ locale, language, rows, actions }: Readonly<ReviewProps>) {
  const stale = rows.filter((row) => row.state === 'stale').length;
  if (rows.length === 0) return <p className="text-muted">{t(locale, 'noFields')}</p>;
  return (
    <div className="grid gap-2">
      {stale > 0 ? (
        <Button
          size="sm"
          onClick={() => {
            actions.onReviewAll(language);
          }}
        >
          {t(locale, 'reviewAll')}
        </Button>
      ) : null}
      <ul className="grid gap-2">
        {rows.map((row) => (
          <RowEditor
            key={`${row.id}:${row.entry?.text ?? ''}:${row.entry?.status ?? ''}`}
            locale={locale}
            language={language}
            row={row}
            actions={actions}
          />
        ))}
      </ul>
    </div>
  );
}
