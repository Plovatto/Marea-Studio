import { creditsFor, MESSAGE_MAX, MESSAGE_MIN } from '@marea/ai/browser';
import { assistant, createTranslator, type Locale } from '@marea/i18n';
import { LIMITS, type CustomStyleKind } from '@marea/schema';
import { Button, ChoiceGrid, TextArea } from '@marea/ui';
import { useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { KeyOffer } from '../../../components/connect-key.tsx';
import { TalkMessage } from '../assistant/talk-message.tsx';
import type { Assistant } from '../assistant/index.ts';

const t = createTranslator(assistant);

const OWN = 'own:';

const TEXTS = {
  buttons: { title: 'createButtonTitle', example: 'buttonExample' },
  cards: { title: 'createCardTitle', example: 'cardExample' },
  backgrounds: { title: 'createBackgroundTitle', example: 'backgroundExample' },
} as const satisfies Record<CustomStyleKind, object>;

export interface OwnCatalog {
  ai: Assistant;
  keyConnected: boolean;
  onRemove: (kind: CustomStyleKind, id: string) => void;
}

type Grid<Value extends string> = ComponentProps<typeof ChoiceGrid<Value>>;

interface StyleCatalogProps<Value extends string> {
  locale: Locale;
  kind: CustomStyleKind;
  styles: readonly { id: string; name: string }[];
  chosen: string | undefined;
  catalog: OwnCatalog;
  label: string;
  showLabel?: boolean;
  look: Grid<Value>['look'];
  builtIn?: {
    value: Value;
    options: Grid<Value>['options'];
    onChange: (value: Value) => void;
  };
  target?: string;
  locked?: (id: string) => string | undefined;
  preview: (id: string) => ReactNode;
  onPickOwn: (id: string) => void;
}

export function StyleCatalog<Value extends string>({
  locale,
  kind,
  styles,
  chosen,
  catalog: { ai, keyConnected, onRemove },
  label,
  showLabel = false,
  look,
  builtIn,
  target,
  locked,
  preview,
  onPickOwn,
}: Readonly<StyleCatalogProps<Value>>) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const tile = useRef<HTMLButtonElement>(null);
  const full = styles.length >= LIMITS.customStyles;
  const asked = ai.style === kind;
  const creating = asked && ai.busy;

  const create = async () => {
    if (!(await ai.start({ style: kind, message: text, sectionId: target }))) return;
    setText('');
    setOpen(false);
    tile.current?.focus();
  };

  const own = styles.map((style) => ({
    value: `${OWN}${style.id}`,
    label: style.name,
    preview: preview(style.id),
    disabled: locked?.(style.id) !== undefined,
    suffix: (
      <>
        <span className="pointer-events-none absolute top-1.5 left-1.5 rounded-full bg-action px-1.5 py-0.5 text-[9.5px] font-bold text-on-action">
          <span className="sr-only">{', '}</span>
          {t(locale, 'ownTag')}
        </span>
        {locked?.(style.id) === undefined ? null : (
          <span className="sr-only">
            {', '}
            {locked(style.id)}
          </span>
        )}
      </>
    ),
    overlay: (
      <button
        type="button"
        data-reach
        aria-label={t(locale, 'removeOwn', { name: style.name })}
        title={t(locale, 'removeOwn', { name: style.name })}
        className="absolute top-1 right-1 grid size-[22px] place-items-center rounded-full bg-ink text-xs leading-none text-surface"
        onClick={() => {
          onRemove(kind, style.id);
          tile.current?.focus();
        }}
      >
        ×
      </button>
    ),
  }));

  return (
    <div className="grid gap-2">
      <ChoiceGrid<string>
        label={label}
        showLabel={showLabel}
        look={look}
        value={chosen === undefined ? (builtIn?.value ?? '') : `${OWN}${chosen}`}
        options={[...(builtIn?.options ?? []), ...own]}
        extra={
          <button
            ref={tile}
            type="button"
            aria-expanded={open && !full}
            aria-disabled={full}
            className="flex min-h-[76px] flex-col items-center justify-center gap-1 rounded-xl border-[1.5px] border-dashed border-action p-2.5 text-center text-[11.5px] font-semibold text-actx aria-disabled:cursor-not-allowed aria-disabled:opacity-60"
            onClick={() => {
              if (!full) setOpen((current) => !current);
            }}
          >
            <span aria-hidden="true" className="text-xl leading-none">
              +
            </span>
            {t(locale, 'createWithAi')}
          </button>
        }
        onChange={(picked) => {
          if (picked.startsWith(OWN)) {
            onPickOwn(picked.slice(OWN.length));
            return;
          }
          const option = builtIn?.options.find((entry) => entry.value === picked);
          if (option) builtIn?.onChange(option.value);
        }}
      />
      <p className="text-xs text-muted">
        {t(locale, 'catalogCount', { count: styles.length, max: LIMITS.customStyles })}
      </p>
      {full ? <p className="text-xs text-muted">{t(locale, 'catalogFull')}</p> : null}
      {open && !full ? (
        <form
          className="grid gap-2 rounded-xl border border-action bg-acbg p-3"
          aria-busy={creating}
          onSubmit={(event) => {
            event.preventDefault();
            void create();
          }}
        >
          <TextArea
            label={t(locale, TEXTS[kind].title)}
            placeholder={t(locale, TEXTS[kind].example)}
            hint={
              keyConnected
                ? t(locale, 'costOwnKey')
                : t(locale, 'cost', { credits: creditsFor('adjust') })
            }
            rows={3}
            required
            minLength={MESSAGE_MIN}
            maxLength={MESSAGE_MAX}
            readOnly={creating}
            value={text}
            onChange={(event) => {
              setText(event.target.value);
            }}
          />
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                if (creating) ai.cancel();
                setOpen(false);
                tile.current?.focus();
              }}
            >
              {t(locale, 'cancel')}
            </Button>
            <Button type="submit" size="sm" aria-disabled={ai.busy}>
              {t(locale, 'create')}
            </Button>
          </div>
        </form>
      ) : null}
      {asked ? (
        <div className="grid gap-1 text-xs text-muted">
          <p>{ai.status}</p>
          <KeyOffer locale={locale} error={ai.error} usage={ai.usage} />
          <TalkMessage locale={locale} talk={ai.talk} onPick={ai.pick} />
          {ai.reply ? <p>{ai.reply}</p> : null}
          {ai.notes.map((note) => (
            <p key={note}>{note}</p>
          ))}
          {!ai.busy && !ai.applied ? ai.steps.map((step) => <p key={step}>{step}</p>) : null}
        </div>
      ) : null}
    </div>
  );
}
