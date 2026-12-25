import { chrome, createTranslator, type Locale } from '@marea/i18n';
import { useCallback, useId, useRef, useState } from 'react';
import { useDismiss } from './use-dismiss.ts';
import { Icon } from './view-controls.tsx';

const t = createTranslator(chrome);

const SEARCH_MIN = 2;
const SEARCH_MAX = 7;

export interface SearchOption {
  id: string;
  label: string;
  where: string;
  go: () => void;
}

const fold = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase();

function matchOptions(options: readonly SearchOption[], query: string) {
  const needle = fold(query.trim());
  if (needle.length < SEARCH_MIN) return [];
  return options
    .filter((option) => fold(option.label).includes(needle) || fold(option.where).includes(needle))
    .slice(0, SEARCH_MAX);
}

interface OptionSearchProps {
  locale: Locale;
  options: readonly SearchOption[];
}

export function OptionSearch({ locale, options }: Readonly<OptionSearchProps>) {
  const holder = useRef<HTMLDivElement>(null);
  const listId = useId();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const close = useCallback(() => {
    setOpen(false);
  }, []);
  useDismiss(holder, open, close);
  const results = matchOptions(options, query);
  const showing = open && query.trim().length >= SEARCH_MIN;

  return (
    <div ref={holder} className="relative w-[140px] max-w-full">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-3 left-[11px] text-muted"
      >
        <Icon size={15}>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </Icon>
      </span>
      <input
        type="search"
        aria-label={t(locale, 'searchLabel')}
        aria-controls={listId}
        value={query}
        placeholder={t(locale, 'searchPlaceholder')}
        autoComplete="off"
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
        }}
        onFocus={() => {
          setOpen(true);
        }}
        onKeyDown={(event) => {
          const first = results[0];
          if (event.key === 'Enter' && first) {
            event.preventDefault();
            first.go();
            setOpen(false);
          }
        }}
        className="h-[39px] w-full rounded-[11px] border border-line bg-s2 pr-3 pl-[33px] text-[13px] text-ink outline-none focus-visible:outline-2 focus-visible:outline-ink focus-visible:outline-solid"
      />
      <div
        id={listId}
        role="group"
        aria-label={t(locale, 'searchResults')}
        hidden={!showing}
        className="absolute top-11 right-0 z-40 w-[290px] max-w-[calc(100vw-1rem)] rounded-[14px] border border-line bg-surface p-1.5 shadow-[0_18px_44px_rgba(20,18,30,0.14)]"
      >
        {results.length === 0 ? (
          <p className="px-2.5 py-2 text-[12.5px] text-muted">{t(locale, 'searchNone')}</p>
        ) : null}
        {results.map((option) => (
          <button
            key={option.id}
            type="button"
            onClick={() => {
              option.go();
              setOpen(false);
            }}
            className="flex w-full justify-between gap-2.5 rounded-[9px] px-2.5 py-[9px] text-left text-[13px] hover:bg-s3 focus-visible:outline-2 focus-visible:outline-ink focus-visible:outline-solid"
          >
            <span>{option.label}</span>
            <span className="text-xs text-muted">{option.where}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
