import { chrome, createTranslator, phone, type Locale } from '@marea/i18n';
import { useState } from 'react';
import { AccordionGroup } from './accordion-group.tsx';

const t = createTranslator(chrome);
const tPhone = createTranslator(phone);

export interface GuideStep {
  id: string;
  label: string;
  done: boolean;
  go: () => void;
}

interface GuidePanelProps {
  locale: Locale;
  steps: readonly GuideStep[];
}

export function GuidePanel({ locale, steps }: Readonly<GuidePanelProps>) {
  const [open, setOpen] = useState(true);
  const done = steps.filter((step) => step.done).length;
  const percent = Math.round((done / steps.length) * 100);

  return (
    <AccordionGroup
      title={tPhone(locale, 'hintsTitle')}
      hint={t(locale, 'guideDone', { done, total: steps.length })}
      open={open}
      onToggle={() => {
        setOpen((current) => !current);
      }}
    >
      <div
        role="progressbar"
        aria-label={tPhone(locale, 'hintsTitle')}
        aria-valuemin={0}
        aria-valuemax={steps.length}
        aria-valuenow={done}
        className="h-1.5 overflow-hidden rounded-full bg-s2"
      >
        <div
          style={{ width: `${String(percent)}%` }}
          className="h-full rounded-full bg-action transition-[width] duration-[400ms]"
        />
      </div>
      {steps.map((step) => (
        <button
          key={step.id}
          type="button"
          onClick={step.go}
          className="flex items-center gap-2.5 rounded-[9px] px-1.5 py-2 text-left text-[13px] hover:bg-s3 focus-visible:outline-2 focus-visible:outline-ink focus-visible:outline-solid"
        >
          <span
            aria-hidden={step.done ? undefined : 'true'}
            className={`grid size-[22px] flex-none place-items-center rounded-full text-xs font-bold ${step.done ? 'bg-action text-on-action' : 'border-[1.5px] border-line-strong text-transparent'}`}
          >
            ✓
          </span>
          <span className={`flex-1 ${step.done ? 'text-muted line-through' : 'font-medium'}`}>
            {step.label}
          </span>
        </button>
      ))}
    </AccordionGroup>
  );
}
