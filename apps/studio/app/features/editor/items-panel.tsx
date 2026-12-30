import { createTranslator, studio, type Locale } from '@marea/i18n';
import { sectionForm } from '@marea/schema';
import { Button } from '@marea/ui';
import { useId, type KeyboardEvent } from 'react';
import { flushSync } from 'react-dom';
import { newSectionId, type Section } from '../../lib/sections.ts';
import { ApprovedTestimonials, type ApprovedSource } from './apps/approved-testimonials.tsx';
import { ContactFieldControls } from './apps/contact-fields.tsx';
import { PlanFields, type PlanActions } from './apps/plan-fields.tsx';
import { TestimonialPhoto } from './apps/testimonial-photo.tsx';
import { MoveButtons, type Change } from './move/index.ts';
import { PANEL } from './nav/index.ts';
import { SectionFields } from './section-fields.tsx';
import {
  addItem,
  isContactField,
  lastRequired,
  moveItem,
  removeItem,
  requiredHintId,
  setCurrency,
  setHighlighted,
  setItem,
  type Item,
  type Plan,
  type UploadImage,
} from './shared/index.ts';
import { arrowDelta } from './use-shortcuts.ts';

const t = createTranslator(studio);

interface ItemsPanelProps {
  locale: Locale;
  language: string;
  section: Section;
  change: Change;
  onDone: () => void;
  announce: (message: string) => void;
  upload: UploadImage;
  approved: ApprovedSource | undefined;
}

const itemName = (item: Item) => {
  if ('label' in item) return item.label;
  if ('question' in item) return item.question;
  if ('name' in item) return item.name;
  if ('title' in item) return item.title;
  return 'prize' in item ? item.prize : item.text;
};

export function ItemsPanel({
  locale,
  language,
  section,
  change,
  onDone,
  announce,
  upload,
  approved,
}: Readonly<ItemsPanelProps>) {
  const form = sectionForm(section.type);
  const items: readonly Item[] = section.items;
  const contactFields = items.filter(isContactField);
  const reason = useId();
  const atMinimum = items.length <= form.minItems;
  const soleRequired = (item: Item) => isContactField(item) && lastRequired(contactFields, item);
  const removeReason = (item: Item) => {
    if (isContactField(item) && soleRequired(item)) return requiredHintId(item);
    return atMinimum ? `${reason}-min` : undefined;
  };
  const atMaximum = items.length >= form.maxItems;

  const move = (item: Item, to: number) => {
    if (to < 0 || to >= items.length) return;
    change((site) => moveItem(site, section.id, item.id, to));
    announce(
      t(locale, 'itemMoved', { name: itemName(item), position: to + 1, total: items.length }),
    );
  };

  const onKeyDown = (item: Item, index: number) => (event: KeyboardEvent<HTMLElement>) => {
    const delta = arrowDelta(event);
    if (!delta || event.target instanceof HTMLSelectElement) return;
    event.preventDefault();
    event.stopPropagation();
    const focused = document.activeElement as HTMLElement | null;
    flushSync(() => {
      move(item, index + delta);
    });
    focused?.focus();
  };

  const planActions = (plan: Plan): PlanActions => ({
    set: (path, value, typing) => {
      change(
        (site) => setItem(site, section.id, plan.id, path, value),
        typing ? [section.id, plan.id, ...path].join('.') : undefined,
      );
    },
    currency: (currency) => {
      change((site) => setCurrency(site, section.id, currency));
    },
    highlight: (highlighted) => {
      change((site) => setHighlighted(site, section.id, plan.id, highlighted));
    },
    done: onDone,
  });

  return (
    <div className={PANEL}>
      <h3 className="font-semibold">{t(locale, 'items')}</h3>
      <ol className="grid gap-3">
        {items.map((item, index) => (
          <li
            key={item.id}
            aria-label={t(locale, 'itemNumber', { position: index + 1 })}
            onKeyDown={onKeyDown(item, index)}
            className="grid gap-2 rounded-lg border border-line p-2"
          >
            <SectionFields
              locale={locale}
              section={section}
              change={change}
              onDone={onDone}
              fields={form.item}
              values={item}
              item={item}
            />
            <TestimonialPhoto
              locale={locale}
              section={section}
              item={item}
              change={change}
              announce={announce}
              upload={upload}
            />
            {isContactField(item) ? (
              <ContactFieldControls
                locale={locale}
                field={item}
                fields={contactFields}
                emailHintId={`${reason}-email`}
                onSet={(path, value) => {
                  change((site) => setItem(site, section.id, item.id, path, value));
                }}
              />
            ) : null}
            {'price' in item ? (
              <PlanFields
                locale={locale}
                language={language}
                plan={item}
                plans={items as readonly Plan[]}
                actions={planActions(item)}
              />
            ) : null}
            <div className="flex flex-wrap gap-1">
              <MoveButtons
                locale={locale}
                index={index}
                total={items.length}
                onMove={(to) => {
                  move(item, to);
                }}
              />
              <Button
                size="sm"
                variant="secondary"
                disabled={atMinimum || soleRequired(item)}
                aria-describedby={removeReason(item)}
                onClick={() => {
                  change((site) => removeItem(site, section.id, item.id));
                }}
              >
                {t(locale, 'removeItem')}
              </Button>
            </div>
          </li>
        ))}
      </ol>
      {contactFields.some((field) => field.type === 'email') ? (
        <p id={`${reason}-email`} className="text-sm">
          {t(locale, 'contactOneEmail')}
        </p>
      ) : null}
      {atMinimum ? (
        <p id={`${reason}-min`} className="text-sm">
          {t(locale, 'itemMinimum', { min: form.minItems })}
        </p>
      ) : null}
      <Button
        variant="secondary"
        disabled={atMaximum}
        aria-describedby={atMaximum ? `${reason}-max` : undefined}
        onClick={() => {
          change((site) => addItem(site, section.id, newSectionId()));
        }}
      >
        {t(locale, 'addItem')}
      </Button>
      {atMaximum ? (
        <p id={`${reason}-max`} className="text-sm">
          {t(locale, 'itemMaximum', { max: form.maxItems })}
        </p>
      ) : null}
      {approved ? (
        <ApprovedTestimonials
          locale={locale}
          source={approved}
          section={section}
          change={change}
          announce={announce}
        />
      ) : null}
    </div>
  );
}
