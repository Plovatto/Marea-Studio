import { createTranslator, studio, type Locale } from '@marea/i18n';
import {
  FONT_CATEGORIES,
  FONT_GROUPS,
  FONTS,
  FONTS_WITHOUT_LATIN_EXT,
  type FontCategory,
} from '@marea/schema';
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';

const t = createTranslator(studio);

const CATEGORY_KEYS = {
  all: 'fontCategoryAll',
  sans: 'fontSans',
  serif: 'fontSerif',
  display: 'fontDisplay',
  hand: 'fontHand',
  mono: 'fontMono',
} as const;

type Filter = FontCategory | 'all';

const matching = (query: string, filter: Filter) => {
  const wanted = query.trim().toLowerCase();
  const fonts = filter === 'all' ? FONTS : FONT_GROUPS[filter];
  return fonts.filter((font) => font.toLowerCase().includes(wanted));
};

function useSeen() {
  const ref = useRef<HTMLLIElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      setSeen(true);
      observer.disconnect();
    });
    observer.observe(node);
    return () => {
      observer.disconnect();
    };
  }, []);
  return { ref, seen };
}

interface OptionProps {
  id: string;
  locale: Locale;
  font: string;
  selected: boolean;
  active: boolean;
  follow: boolean;
  focused: boolean;
  blocked: boolean;
  onChoose: () => void;
}

function Option(props: Readonly<OptionProps>) {
  const { id, locale, font, selected, active, follow, focused, blocked, onChoose } = props;
  const { ref, seen } = useSeen();
  const extended = !FONTS_WITHOUT_LATIN_EXT.includes(font);

  useEffect(() => {
    if (active && follow) ref.current?.scrollIntoView({ block: 'nearest' });
  }, [active, follow, ref]);

  return (
    <li
      ref={ref}
      id={id}
      role="option"
      title={font}
      aria-selected={selected}
      aria-disabled={blocked && !extended}
      onClick={onChoose}
      onMouseDown={(event) => {
        event.preventDefault();
      }}
      className={`flex cursor-pointer flex-col items-start gap-[3px] rounded-xl border-[1.5px] px-2.5 py-[9px] text-left text-[11.5px] aria-disabled:cursor-not-allowed aria-disabled:opacity-60 ${selected ? 'border-action bg-acbg font-semibold text-actx' : 'border-line bg-surface font-medium text-text-2'} ${active && follow && focused ? 'outline-2 outline-ink outline-solid' : ''}`}
    >
      <span
        aria-hidden="true"
        className="block max-w-full text-[22px] leading-[1.15] text-ink"
        style={seen ? { fontFamily: `'${font}'` } : undefined}
      >
        Aa Bb
      </span>
      <span className="max-w-full truncate text-[11px] font-normal text-muted">{font}</span>
      {extended ? <span className="sr-only">{t(locale, 'fontLatinExt')}</span> : null}
      {blocked && !extended ? (
        <span className="block text-[11px]">{t(locale, 'fontNoGlyphs')}</span>
      ) : null}
    </li>
  );
}

const chip = (on: boolean) =>
  `shrink-0 whitespace-nowrap rounded-full border px-[11px] py-1.5 text-[12.5px] ${on ? 'border-action bg-acbg font-semibold text-actx' : 'border-line bg-surface font-medium text-text-2'}`;

interface FontCatalogProps {
  locale: Locale;
  label: string;
  value: string;
  blocked: boolean;
  onChoose: (font: string) => void;
}

export function FontCatalog({
  locale,
  label,
  value,
  blocked,
  onChoose,
}: Readonly<FontCatalogProps>) {
  const prefix = useId();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [active, setActive] = useState(() => Math.max(FONTS.indexOf(value), 0));
  const [follow, setFollow] = useState(false);
  const [focused, setFocused] = useState(false);
  const fonts = matching(query, filter);
  const optionId = (index: number) => `${prefix}-option-${String(index)}`;
  const listId = `${prefix}-list`;

  const choose = (font: string) => {
    if (blocked && FONTS_WITHOUT_LATIN_EXT.includes(font)) return;
    setFollow(false);
    onChoose(font);
  };

  const moves: Record<string, number> = {
    ArrowDown: Math.min(active + 1, fonts.length - 1),
    ArrowUp: Math.max(active - 1, 0),
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const target = moves[event.key];
    const font = fonts[active];
    if (target !== undefined) {
      setActive(Math.max(target, 0));
      setFollow(true);
    } else if (event.key === 'Enter' && font) choose(font);
    else return;
    event.preventDefault();
  };

  return (
    <>
      <div className="relative">
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
          className="absolute top-3 left-[11px] text-muted"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input
          type="text"
          role="combobox"
          aria-label={t(locale, 'fontSearch')}
          aria-expanded
          aria-controls={listId}
          aria-activedescendant={follow && focused && fonts[active] ? optionId(active) : undefined}
          autoComplete="off"
          placeholder={t(locale, 'fontSearchPlaceholder', { count: String(FONTS.length) })}
          value={query}
          className="h-[39px] w-full rounded-[11px] border border-line bg-surface pr-3 pl-[33px] text-[13px]"
          onKeyDown={onKeyDown}
          onFocus={() => {
            setFocused(true);
          }}
          onBlur={() => {
            setFocused(false);
          }}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
            setFollow(false);
          }}
        />
      </div>
      <fieldset>
        <legend className="sr-only">{t(locale, 'fontCategory')}</legend>
        <div className="flex gap-[5px] overflow-x-auto pb-0.5">
          {(['all', ...FONT_CATEGORIES] as const).map((category) => (
            <button
              key={category}
              type="button"
              aria-pressed={filter === category}
              className={chip(filter === category)}
              onClick={() => {
                setFilter(category);
                setActive(0);
                setFollow(false);
              }}
            >
              {t(locale, CATEGORY_KEYS[category])}
            </button>
          ))}
        </div>
      </fieldset>
      <p role="status" className="sr-only">
        {t(locale, 'fontCount', { count: String(fonts.length) })}
      </p>
      <ul
        id={listId}
        role="listbox"
        aria-label={label}
        className="grid max-h-[300px] grid-cols-[repeat(auto-fill,minmax(128px,1fr))] gap-1.5 overflow-y-auto p-0.5"
      >
        {fonts.map((font, index) => (
          <Option
            key={font}
            id={optionId(index)}
            locale={locale}
            font={font}
            selected={font === value}
            active={index === active}
            follow={follow}
            focused={focused}
            blocked={blocked}
            onChoose={() => {
              choose(font);
            }}
          />
        ))}
      </ul>
      {fonts.length === 0 ? (
        <span className="text-[12.5px] text-muted">{t(locale, 'fontNone')}</span>
      ) : null}
    </>
  );
}
