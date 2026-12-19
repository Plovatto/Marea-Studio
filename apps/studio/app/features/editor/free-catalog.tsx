import { createTranslator, studio, type Locale } from '@marea/i18n';
import { FREE_KINDS, type FreeKind } from '@marea/schema';
import { useState } from 'react';
import { AccordionGroup } from './accordion-group.tsx';

const t = createTranslator(studio);

export const FREE_DRAG_TYPE = 'application/x-marea-free';

export const FREE_KIND_KEYS = {
  imagem: 'freeKindImage',
  texto: 'freeKindText',
  botao: 'freeKindButton',
  selo: 'freeKindBadge',
  forma: 'freeKindShape',
  estrela: 'freeKindSparkle',
} as const satisfies Record<FreeKind, string>;

const GLYPHS = {
  imagem: '▣',
  texto: 'T',
  botao: '▭',
  selo: '✺',
  forma: '●',
  estrela: '✦',
} as const satisfies Record<FreeKind, string>;

export const isFreeKind = (value: string): value is FreeKind =>
  (FREE_KINDS as readonly string[]).includes(value);

interface FreeCatalogProps {
  locale: Locale;
  onAdd: (kind: FreeKind) => void;
}

export function FreeCatalog({ locale, onAdd }: Readonly<FreeCatalogProps>) {
  const [open, setOpen] = useState(true);
  return (
    <div className="flex flex-col gap-2.5">
      <AccordionGroup
        title={t(locale, 'freeGroup')}
        hint={t(locale, 'freeGroupHint')}
        open={open}
        onToggle={() => {
          setOpen(!open);
        }}
      >
        <div className="grid grid-cols-[repeat(auto-fill,minmax(88px,1fr))] gap-1.5">
          {FREE_KINDS.map((kind) => (
            <button
              key={kind}
              type="button"
              draggable
              title={t(locale, 'freeAddHint')}
              onDragStart={(event) => {
                event.dataTransfer.setData(FREE_DRAG_TYPE, kind);
                event.dataTransfer.effectAllowed = 'copy';
              }}
              onClick={() => {
                onAdd(kind);
              }}
              className="flex cursor-grab flex-col items-center gap-1.5 rounded-xl border border-line bg-surface px-1.5 py-2.5 text-xs font-medium focus-visible:outline-2 focus-visible:outline-ink"
            >
              <span
                aria-hidden="true"
                className="grid size-10 place-items-center rounded-[11px] bg-acbg text-lg font-bold text-actx"
              >
                {GLYPHS[kind]}
              </span>
              <span>{t(locale, FREE_KIND_KEYS[kind])}</span>
            </button>
          ))}
        </div>
        <p className="text-xs leading-normal text-muted">{t(locale, 'freeDropTip')}</p>
      </AccordionGroup>
    </div>
  );
}
