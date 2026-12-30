import { createTranslator, purpose as catalog, type Locale } from '@marea/i18n';
import { GoalChips, VibePicker } from '../../../components/purpose-fields.tsx';
import type { Purpose } from '../../../lib/purpose.ts';
import { AccordionGroup } from '../shared/index.ts';

const t = createTranslator(catalog);

interface PurposePanelProps {
  locale: Locale;
  purpose: Purpose;
  open: boolean;
  onToggle: () => void;
  onChange: (purpose: Purpose) => void;
}

export function PurposePanel({
  locale,
  purpose,
  open,
  onToggle,
  onChange,
}: Readonly<PurposePanelProps>) {
  return (
    <AccordionGroup title={t(locale, 'panelTitle')} open={open} onToggle={onToggle}>
      <p className="text-xs text-muted">{t(locale, 'panelHint')}</p>
      <GoalChips locale={locale} purpose={purpose} onChange={onChange} />
      <VibePicker locale={locale} purpose={purpose} onChange={onChange} />
    </AccordionGroup>
  );
}
