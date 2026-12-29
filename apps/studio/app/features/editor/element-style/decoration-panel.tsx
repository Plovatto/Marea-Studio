import { decorationReach, type DecorationReach } from '@marea/blocks';
import { createTranslator, studio, type Locale } from '@marea/i18n';
import type { Decoration, DecorationAnchor, Site } from '@marea/schema';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Section } from '../../../lib/sections.ts';
import { AccordionGroup } from '../shared/index.ts';
import { moveDecoration, removeDecoration } from './decoration-ops.ts';
import { tStyle } from './element-style-controls.tsx';
import type { Change } from '../move/index.ts';

const t = createTranslator(studio);

const ANCHOR_KEYS = {
  'corner-tl': 'anchorCornerTl',
  'corner-tr': 'anchorCornerTr',
  'corner-bl': 'anchorCornerBl',
  'corner-br': 'anchorCornerBr',
  'edge-top': 'anchorEdgeTop',
  'edge-right': 'anchorEdgeRight',
  'edge-bottom': 'anchorEdgeBottom',
  'edge-left': 'anchorEdgeLeft',
  'behind-title': 'anchorBehindTitle',
  between: 'anchorBetween',
} as const satisfies Record<DecorationAnchor, string>;

const REACH_KEYS = {
  dimmed: 'decoDimmed',
  hidden: 'decoHidden',
} as const satisfies Record<Exclude<DecorationReach, 'full'>, string>;

const ROW_BUTTON =
  'min-h-11 min-w-11 rounded-[11px] border border-line bg-surface px-3 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-ink aria-disabled:opacity-50';

interface DecorationPanelProps {
  locale: Locale;
  theme: Site['theme'];
  section: Section;
  above: Section | undefined;
  change: Change;
}

export function DecorationPanel({
  locale,
  theme,
  section,
  above,
  change,
}: Readonly<DecorationPanelProps>) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const body = useRef<HTMLDivElement>(null);
  const focusNext = useRef<string | null>(null);
  const list = useMemo(() => section.decorations ?? [], [section.decorations]);
  useEffect(() => {
    const id = focusNext.current;
    if (id === null) return;
    focusNext.current = null;
    const target = body.current?.querySelector<HTMLElement>(`[data-remove="${id}"]`);
    (target ?? body.current)?.focus();
  }, [list]);
  const reach = decorationReach(section, above, theme);
  const nameOf = (entry: Decoration, index: number) =>
    tStyle(locale, 'decoName', { n: index + 1, place: tStyle(locale, ANCHOR_KEYS[entry.anchor]) });

  const move = (entry: Decoration, index: number, to: number) => {
    if (to < 0 || to >= list.length) return;
    change((site) => moveDecoration(site, section.id, entry.id, to));
    setMessage(
      tStyle(locale, 'decoMoved', {
        name: nameOf(entry, index),
        position: to + 1,
        total: list.length,
      }),
    );
  };

  const remove = (entry: Decoration, index: number) => {
    change((site) => removeDecoration(site, section.id, entry.id));
    setMessage(tStyle(locale, 'decoRemoved', { name: nameOf(entry, index) }));
    focusNext.current = (list[index + 1] ?? list[index - 1])?.id ?? '';
  };

  return (
    <AccordionGroup
      title={tStyle(locale, 'decoTitle')}
      hint={tStyle(locale, 'decoCount', { count: list.length })}
      open={open}
      onToggle={() => {
        setOpen((current) => !current);
      }}
    >
      <div
        ref={body}
        tabIndex={-1}
        className="grid gap-2 focus-visible:outline-2 focus-visible:outline-ink"
      >
        <p role="status" className="sr-only">
          {message}
        </p>
        {list.length === 0 ? (
          <p className="text-xs text-muted">{tStyle(locale, 'decoEmpty')}</p>
        ) : (
          <ol className="grid gap-2">
            {list.map((entry, index) => {
              const label = nameOf(entry, index);
              const state = reach[entry.id];
              return (
                <li
                  key={entry.id}
                  className="grid gap-1.5 rounded-[10px] border border-line bg-panel p-2"
                >
                  <span className="text-[13px] font-medium wrap-anywhere">{label}</span>
                  {state && state !== 'full' ? (
                    <span className="text-xs text-muted">{tStyle(locale, REACH_KEYS[state])}</span>
                  ) : null}
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      aria-disabled={index === 0 || undefined}
                      aria-label={`${t(locale, 'moveUp')}: ${label}`}
                      className={ROW_BUTTON}
                      onClick={() => {
                        move(entry, index, index - 1);
                      }}
                    >
                      {t(locale, 'moveUp')}
                    </button>
                    <button
                      type="button"
                      aria-disabled={index === list.length - 1 || undefined}
                      aria-label={`${t(locale, 'moveDown')}: ${label}`}
                      className={ROW_BUTTON}
                      onClick={() => {
                        move(entry, index, index + 1);
                      }}
                    >
                      {t(locale, 'moveDown')}
                    </button>
                    <button
                      type="button"
                      data-remove={entry.id}
                      aria-label={`${t(locale, 'removeSection')}: ${label}`}
                      className={ROW_BUTTON}
                      onClick={() => {
                        remove(entry, index);
                      }}
                    >
                      {t(locale, 'removeSection')}
                    </button>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </AccordionGroup>
  );
}
