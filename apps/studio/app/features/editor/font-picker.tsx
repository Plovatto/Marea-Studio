import { createTranslator, studio, type Locale } from '@marea/i18n';
import {
  FONT_CATEGORIES,
  FONT_GROUPS,
  FONTS,
  FONTS_WITHOUT_LATIN_EXT,
  type FontCategory,
} from '@marea/schema';
import { Field, Select } from '@marea/ui';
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
  blocked: boolean;
  onChoose: () => void;
}

function Option(props: Readonly<OptionProps>) {
  const { id, locale, font, selected, active, blocked, onChoose } = props;
  const { ref, seen } = useSeen();
  const extended = !FONTS_WITHOUT_LATIN_EXT.includes(font);

  useEffect(() => {
    if (active) ref.current?.scrollIntoView({ block: 'nearest' });
  }, [active, ref]);

  return (
    <li
      ref={ref}
      id={id}
      role="option"
      aria-selected={selected}
      aria-disabled={blocked && !extended}
      onClick={onChoose}
      onMouseDown={(event) => {
        event.preventDefault();
      }}
      className={`cursor-pointer rounded-md px-3 py-2 aria-disabled:cursor-not-allowed aria-disabled:text-muted aria-selected:font-bold ${active ? 'outline-2 outline-ink outline-solid' : ''}`}
    >
      <span className="block text-lg" style={seen ? { fontFamily: `'${font}'` } : undefined}>
        {font}
      </span>
      {extended ? <span className="text-xs">{t(locale, 'fontLatinExt')}</span> : null}
      {blocked && !extended ? (
        <span className="block text-xs">{t(locale, 'fontNoGlyphs')}</span>
      ) : null}
    </li>
  );
}

interface CatalogProps {
  locale: Locale;
  label: string;
  value: string;
  blocked: boolean;
  onChoose: (font: string) => void;
  onClose: () => void;
}

function Catalog({ locale, label, value, blocked, onChoose, onClose }: Readonly<CatalogProps>) {
  const prefix = useId();
  const search = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [active, setActive] = useState(() => Math.max(FONTS.indexOf(value), 0));
  const fonts = matching(query, filter);
  const optionId = (index: number) => `${prefix}-option-${String(index)}`;
  const listId = `${prefix}-list`;

  useEffect(() => {
    search.current?.querySelector('input')?.focus();
  }, []);

  const choose = (font: string) => {
    if (blocked && FONTS_WITHOUT_LATIN_EXT.includes(font)) return;
    onChoose(font);
  };

  const moves: Record<string, number> = {
    ArrowDown: Math.min(active + 1, fonts.length - 1),
    ArrowUp: Math.max(active - 1, 0),
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onClose();
      return;
    }
    if (!(event.target instanceof HTMLInputElement)) return;
    const target = moves[event.key];
    const font = fonts[active];
    if (target !== undefined) setActive(Math.max(target, 0));
    else if (event.key === 'Enter' && font) choose(font);
    else return;
    event.preventDefault();
  };

  return (
    <div className="grid gap-2 rounded-lg border border-line p-2" onKeyDown={onKeyDown}>
      <div ref={search}>
        <Field
          label={t(locale, 'fontSearch')}
          type="search"
          role="combobox"
          aria-expanded
          aria-controls={listId}
          aria-activedescendant={fonts[active] ? optionId(active) : undefined}
          autoComplete="off"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
        />
      </div>
      <Select<Filter>
        label={t(locale, 'fontCategory')}
        value={filter}
        options={(['all', ...FONT_CATEGORIES] as const).map((category) => ({
          value: category,
          label: t(locale, CATEGORY_KEYS[category]),
        }))}
        onChange={(category) => {
          setFilter(category);
          setActive(0);
        }}
      />
      <p role="status" className="text-xs">
        {t(locale, 'fontCount', { count: String(fonts.length) })}
      </p>
      <ul
        id={listId}
        role="listbox"
        aria-label={label}
        className="grid max-h-72 gap-1 overflow-auto"
      >
        {fonts.map((font, index) => (
          <Option
            key={font}
            id={optionId(index)}
            locale={locale}
            font={font}
            selected={font === value}
            active={index === active}
            blocked={blocked}
            onChoose={() => {
              choose(font);
            }}
          />
        ))}
      </ul>
    </div>
  );
}

interface FontPickerProps {
  locale: Locale;
  label: string;
  value: string;
  blocked: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChange: (font: string) => void;
}

export function FontPicker(props: Readonly<FontPickerProps>) {
  const { locale, label, value, blocked, open, onOpenChange, onChange } = props;
  const trigger = useRef<HTMLButtonElement>(null);
  const close = () => {
    onOpenChange(false);
    trigger.current?.focus();
  };

  return (
    <div className="grid gap-2">
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-label={`${label}: ${value}`}
        onClick={() => {
          onOpenChange(!open);
        }}
        className="grid rounded-lg border border-line px-3 py-2 text-left text-sm focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ink focus-visible:outline-solid"
      >
        <span>{label}</span>
        <span className="font-bold">{value}</span>
      </button>
      {open ? (
        <Catalog
          locale={locale}
          label={label}
          value={value}
          blocked={blocked}
          onChoose={(font) => {
            onChange(font);
            close();
          }}
          onClose={close}
        />
      ) : null}
    </div>
  );
}
