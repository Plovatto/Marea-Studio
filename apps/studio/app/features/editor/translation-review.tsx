import { createTranslator, LOCALE_NAMES, translation, type Locale } from '@marea/i18n';
import { LIMITS, type Language, type Site } from '@marea/schema';
import { Button, Segmented } from '@marea/ui';
import { memo, useId, useMemo, useState } from 'react';
import { fieldRows, type FieldRow, type FieldState } from './translation-model.ts';

const t = createTranslator(translation);

const PAGE_SIZE = 25;

const STATE_LABELS = {
  pending: 'fieldPending',
  translated: 'fieldTranslated',
  manual: 'fieldManual',
  reviewed: 'fieldReviewed',
  stale: 'fieldStale',
} as const satisfies Record<FieldState, string>;

type Filter = 'attention' | 'all';

const needsAttention = (row: FieldRow) => row.state === 'pending' || row.state === 'stale';

export interface ReviewActions {
  onEdit: (language: Language, id: string, text: string) => void;
  onStillValid: (language: Language, id: string) => void;
  onDiscard: (language: Language, id: string) => void;
  onReviewAll: (language: Language) => void;
}

interface RowProps {
  locale: Locale;
  language: Language;
  main: Language;
  row: FieldRow;
  actions: ReviewActions;
}

const sameRow = (before: RowProps, after: RowProps) =>
  before.locale === after.locale &&
  before.language === after.language &&
  before.main === after.main &&
  before.actions === after.actions &&
  before.row.id === after.row.id &&
  before.row.source === after.row.source &&
  before.row.entry === after.row.entry &&
  before.row.state === after.row.state;

const RowEditor = memo(function RowEditor({
  locale,
  language,
  main,
  row,
  actions,
}: Readonly<RowProps>) {
  const id = useId();
  const stored = row.entry?.text ?? '';
  const [typed, setTyped] = useState({ draft: stored, base: stored });
  if (typed.base !== stored) {
    setTyped({ base: stored, draft: typed.draft === typed.base ? stored : typed.draft });
  }
  const { draft } = typed;
  const shared = {
    id,
    value: draft,
    maxLength: row.max ?? (row.kind === 'line' ? LIMITS.text : LIMITS.translationText),
    lang: language,
    'aria-describedby': `${id}-source`,
    className: 'w-full rounded-lg border border-line bg-surface p-2',
    onChange: (event: { target: { value: string } }) => {
      setTyped({ base: stored, draft: event.target.value });
    },
  };
  const changed = draft.trim() !== '' && draft !== stored;
  return (
    <li className="grid gap-2 rounded-lg border border-line p-3">
      <p id={`${id}-source`}>
        <span className="font-semibold">{t(locale, 'original')}: </span>
        <span lang={main}>{row.source}</span>
      </p>
      <p className="text-muted">{t(locale, STATE_LABELS[row.state])}</p>
      <label htmlFor={id} className="font-semibold">
        {t(locale, 'translation', { language: LOCALE_NAMES[language] })}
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
}, sameRow);

interface ReviewProps {
  locale: Locale;
  site: Site;
  language: Language;
  actions: ReviewActions;
}

function Summary({ locale, rows }: Readonly<{ locale: Locale; rows: readonly FieldRow[] }>) {
  const stale = rows.filter((row) => row.state === 'stale').length;
  const pending = rows.filter((row) => row.state === 'pending').length;
  const done = pending === 0 && stale === 0;
  return (
    <p role="status">
      {done ? t(locale, 'readyToPublish') : null}
      {stale > 0 ? t(locale, 'staleCount', { count: stale }) : null}
    </p>
  );
}

export function TranslationReview({ locale, site, language, actions }: Readonly<ReviewProps>) {
  const { onEdit, onStillValid, onDiscard, onReviewAll } = actions;
  const stable = useMemo(
    () => ({ onEdit, onStillValid, onDiscard, onReviewAll }),
    [onEdit, onStillValid, onDiscard, onReviewAll],
  );
  const rows = useMemo(() => fieldRows(site, language), [site, language]);
  const [filter, setFilter] = useState<Filter>(() =>
    rows.some(needsAttention) ? 'attention' : 'all',
  );
  const [limit, setLimit] = useState(PAGE_SIZE);
  if (rows.length === 0) return <p className="text-muted">{t(locale, 'noFields')}</p>;
  const listed = filter === 'all' ? rows : rows.filter(needsAttention);
  const visible = listed.slice(0, limit);
  return (
    <div className="grid gap-2">
      <Summary locale={locale} rows={rows} />
      {rows.some((row) => row.state === 'stale') ? (
        <Button
          size="sm"
          onClick={() => {
            actions.onReviewAll(language);
          }}
        >
          {t(locale, 'reviewAll')}
        </Button>
      ) : null}
      <Segmented
        label={t(locale, 'filterLabel')}
        showLabel
        value={filter}
        options={[
          { value: 'attention', label: t(locale, 'filterAttention') },
          { value: 'all', label: t(locale, 'filterAll') },
        ]}
        onChange={(next) => {
          setFilter(next);
          setLimit(PAGE_SIZE);
        }}
      />
      {listed.length === 0 ? <p className="text-muted">{t(locale, 'noAttention')}</p> : null}
      <ul className="grid gap-2">
        {visible.map((row) => (
          <RowEditor
            key={row.id}
            locale={locale}
            language={language}
            main={site.i18n.main}
            row={row}
            actions={stable}
          />
        ))}
      </ul>
      {listed.length > visible.length ? (
        <>
          <p className="text-muted">
            {t(locale, 'showing', { shown: visible.length, total: listed.length })}
          </p>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setLimit(limit + PAGE_SIZE);
            }}
          >
            {t(locale, 'showMore')}
          </Button>
        </>
      ) : null}
    </div>
  );
}
