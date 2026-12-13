import { createTranslator, studio, type Locale } from '@marea/i18n';
import { sectionForm, type FormField, type Site } from '@marea/schema';
import { Button } from '@marea/ui';
import { useId, type KeyboardEvent } from 'react';
import { flushSync } from 'react-dom';
import type { Section } from '../../lib/sections.ts';
import { FormFields } from './form-fields.tsx';
import {
  addItem,
  moveItem,
  removeItem,
  setContent,
  setCurrency,
  setHighlighted,
  setItem,
  type Item,
  type Plan,
} from './items.ts';
import { MoveButtons } from './move-buttons.tsx';
import { newSectionId } from './ops.ts';
import { PlanFields, type PlanActions } from './plan-fields.tsx';
import { arrowDelta } from './use-shortcuts.ts';

const t = createTranslator(studio);

interface InspectorProps {
  locale: Locale;
  language: string;
  section: Section;
  change: (operation: (site: Site) => Site, editing?: string) => void;
  onDone: () => void;
  announce: (message: string) => void;
}

const itemName = (item: Item) => {
  if ('question' in item) return item.question;
  return 'name' in item ? item.name : item.title;
};

export function Inspector({
  locale,
  language,
  section,
  change,
  onDone,
  announce,
}: Readonly<InspectorProps>) {
  const form = sectionForm(section.type);
  const items: readonly Item[] = section.items;
  const reason = useId();
  const atMinimum = items.length <= form.minItems;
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

  const fields = (values: object, list: readonly FormField[], item?: Item) => (
    <FormFields
      locale={locale}
      fields={list}
      values={values}
      onDone={onDone}
      onEdit={(path, value) => {
        change(
          (site) =>
            item
              ? setItem(site, section.id, item.id, path, value)
              : setContent(site, section.id, path, value),
          [section.id, item?.id, ...path].join('.'),
        );
      }}
    />
  );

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
    <div className="grid content-start gap-3">
      <h2 className="font-semibold break-words">{section.name}</h2>
      {fields(section.content, form.content)}
      {form.maxItems > 0 ? (
        <>
          <h3 className="font-semibold">{t(locale, 'items')}</h3>
          <ol className="grid gap-3">
            {items.map((item, index) => (
              <li
                key={item.id}
                aria-label={t(locale, 'itemNumber', { position: index + 1 })}
                onKeyDown={onKeyDown(item, index)}
                className="grid gap-2 rounded-lg border border-line p-2"
              >
                {fields(item, form.item, item)}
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
                    disabled={atMinimum}
                    aria-describedby={atMinimum ? `${reason}-min` : undefined}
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
        </>
      ) : null}
    </div>
  );
}
