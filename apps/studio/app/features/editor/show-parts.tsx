import { createTranslator, studio, type Locale } from '@marea/i18n';
import { sectionForm, type Site } from '@marea/schema';
import { flushSync } from 'react-dom';
import type { Section } from '../../lib/sections.ts';
import { setHidden } from './shared/index.ts';
import { PANEL_BUTTON } from './nav/index.ts';
import { focusHidePart } from './move/index.ts';

const t = createTranslator(studio);

const PART_LABELS = {
  titulo: 'partTitle',
  texto: 'partText',
  selo: 'partBadge',
  botoes: 'partButtons',
  btn2: 'partSecondButton',
  midia: 'partMedia',
  itens: 'partItems',
} as const;

const isPartKey = (key: string): key is keyof typeof PART_LABELS => Object.hasOwn(PART_LABELS, key);

interface ShowPartsProps {
  locale: Locale;
  section: Section;
  change: (operation: (site: Site) => Site) => void;
  announce: (message: string) => void;
}

export function ShowParts({ locale, section, change, announce }: Readonly<ShowPartsProps>) {
  const hidden = section.hide as Record<string, boolean | undefined>;
  const parts = sectionForm(section.type).parts.filter(isPartKey);
  const removed = parts.filter((part) => hidden[part]);
  if (removed.length === 0) return null;

  const restore = (part: (typeof removed)[number]) => {
    flushSync(() => {
      change((site) => setHidden(site, section.id, part, false));
    });
    if (!focusHidePart(section.id, part)) {
      const next =
        document.querySelector<HTMLElement>('[data-restore]') ??
        document.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
      next?.focus();
    }
    announce(t(locale, 'partShown', { part: t(locale, PART_LABELS[part]) }));
  };

  return (
    <div className="grid gap-2 rounded-xl bg-s2 p-3">
      <span className="text-[12.5px] font-semibold">{t(locale, 'hiddenParts')}</span>
      <div className="flex flex-wrap gap-1.5">
        {removed.map((part) => (
          <button
            key={part}
            type="button"
            data-restore
            onClick={() => {
              restore(part);
            }}
            className={`px-[11px] ${PANEL_BUTTON}`}
          >
            {t(locale, 'showPart', { part: t(locale, PART_LABELS[part]) })}
          </button>
        ))}
      </div>
    </div>
  );
}
