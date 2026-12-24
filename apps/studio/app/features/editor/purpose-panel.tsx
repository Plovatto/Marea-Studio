import { createTranslator, purpose as catalog, type Locale } from '@marea/i18n';
import { useState } from 'react';
import { GoalChips, VibePicker } from '../../components/purpose-fields.tsx';
import type { Purpose } from '../../lib/purpose.ts';
import { AccordionGroup } from './accordion-group.tsx';

const t = createTranslator(catalog);

interface PurposePanelProps {
  locale: Locale;
  purpose: Purpose;
  onChange: (purpose: Purpose) => void;
}

export function PurposePanel({ locale, purpose, onChange }: Readonly<PurposePanelProps>) {
  const [open, setOpen] = useState(false);
  return (
    <AccordionGroup
      title={t(locale, 'panelTitle')}
      open={open}
      onToggle={() => {
        setOpen(!open);
      }}
    >
      <p className="text-xs text-muted">{t(locale, 'panelHint')}</p>
      <GoalChips locale={locale} purpose={purpose} onChange={onChange} />
      <VibePicker locale={locale} purpose={purpose} onChange={onChange} />
    </AccordionGroup>
  );
}
