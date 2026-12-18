import { createTranslator, studio, type Locale } from '@marea/i18n';
import { sectionForm, type Site } from '@marea/schema';
import type { Section } from '../../lib/sections.ts';
import { setHidden } from './items.ts';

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

const isPartKey = (key: string): key is keyof typeof PART_LABELS =>
  Object.hasOwn(PART_LABELS, key);

interface ShowPartsProps {
  locale: Locale;
  section: Section;
  change: (operation: (site: Site) => Site) => void;
}

export function ShowParts({ locale, section, change }: Readonly<ShowPartsProps>) {
  const hidden = section.hide as Record<string, boolean | undefined>;
  const parts = sectionForm(section.type).parts.filter(isPartKey);
  const removed = parts.filter((part) => hidden[part]);
  if (removed.length === 0) return null;
  return (
    <div className="grid gap-2 rounded-xl bg-s2 p-3">
      <span className="text-[12.5px] font-semibold">{t(locale, 'hiddenParts')}</span>
      <div className="flex flex-wrap gap-1.5">
        {removed.map((part) => (
          <button
            key={part}
            type="button"
            onClick={() => {
              change((site) => setHidden(site, section.id, part, false));
            }}
            className="h-8 rounded-[9px] border border-line bg-surface px-[11px] text-xs font-medium focus-visible:outline-2 focus-visible:outline-ink"
          >
            {t(locale, 'showPart', { part: t(locale, PART_LABELS[part]) })}
          </button>
        ))}
      </div>
    </div>
  );
}
