import { createTranslator, studio, type Locale } from '@marea/i18n';
import { sectionForm, type AnimationPart, type FormField, type Site } from '@marea/schema';
import { Button } from '@marea/ui';
import { useId, type KeyboardEvent } from 'react';
import { flushSync } from 'react-dom';
import { newSectionId, type Section } from '../../lib/sections.ts';
import { AnimationPanel } from './appearance/animation-panel.tsx';
import { BackgroundPanel } from './appearance/background-panel.tsx';
import type { OwnCatalog } from './appearance/index.ts';
import { AppHint, type AppHintView } from './apps/app-hint.tsx';
import { ApprovedTestimonials, type ApprovedSource } from './apps/approved-testimonials.tsx';
import { BlockFields } from './block-fields.tsx';
import { ContactFieldControls } from './apps/contact-fields.tsx';
import { tStyle } from './element-style/index.ts';
import { ElementStylePanel } from './element-style/element-style-panel.tsx';
import { FormFields } from './shared/index.ts';
import type { UploadImage } from './shared/index.ts';
import { InspectorHeader } from './shared/index.ts';
import { InspectorTabs } from './shared/index.ts';
import {
  addItem,
  isContactField,
  lastRequired,
  moveItem,
  removeItem,
  requiredHintId,
  setContent,
  setCurrency,
  setHighlighted,
  setItem,
  type Item,
  type Plan,
} from './shared/index.ts';
import { MoveButtons } from './move/index.ts';
import { PANEL } from './nav/index.ts';
import { placeKey, type Change } from './move/index.ts';
import { PartPosition, type Placing } from './move/index.ts';
import { PlanFields, type PlanActions } from './apps/plan-fields.tsx';
import { ShowParts } from './show-parts.tsx';
import { TestimonialPhoto } from './apps/testimonial-photo.tsx';
import { arrowDelta } from './use-shortcuts.ts';

const t = createTranslator(studio);

interface InspectorProps {
  locale: Locale;
  language: string;
  theme: Site['theme'];
  section: Section;
  tab: string;
  onTab: (tab: string) => void;
  part: AnimationPart | undefined;
  onPart: (part: AnimationPart) => void;
  change: Change;
  mareFull: boolean;
  ownBackgrounds: Site['customStyles']['backgrounds'];
  catalog: OwnCatalog;
  onDone: () => void;
  onClose: () => void;
  appHint: AppHintView | undefined;
  approved: ApprovedSource | undefined;
  announce: (message: string) => void;
  flash: (message: string) => void;
  upload: UploadImage;
  placing: Placing | undefined;
  glassFull: boolean;
  above: Section | undefined;
}

const itemName = (item: Item) => {
  if ('label' in item) return item.label;
  if ('question' in item) return item.question;
  if ('name' in item) return item.name;
  if ('title' in item) return item.title;
  return 'prize' in item ? item.prize : item.text;
};

export function Inspector({
  locale,
  language,
  theme,
  section,
  tab,
  onTab,
  part,
  onPart,
  change,
  mareFull,
  ownBackgrounds,
  catalog,
  onDone,
  onClose,
  appHint,
  approved,
  announce,
  flash,
  upload,
  placing,
  glassFull,
  above,
}: Readonly<InspectorProps>) {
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

  const itemsPanel = (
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
            {fields(item, form.item, item)}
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

  const tabs = [
    {
      id: 'texts',
      label: t(locale, 'navTabTexts'),
      content: (
        <div className={PANEL}>
          {placing ? (
            <PartPosition
              key={placeKey(placing.target)}
              locale={locale}
              change={change}
              announce={announce}
              {...placing}
            />
          ) : null}
          {appHint ? <AppHint locale={locale} {...appHint} /> : null}
          {fields(section.content, form.content)}
          <BlockFields
            locale={locale}
            section={section}
            change={change}
            onDone={onDone}
            announce={announce}
            upload={upload}
          />
          <ShowParts locale={locale} section={section} change={change} announce={announce} />
        </div>
      ),
    },
    ...(form.maxItems > 0 ? [{ id: 'items', label: t(locale, 'items'), content: itemsPanel }] : []),
    {
      id: 'background',
      label: t(locale, 'sectionTabBackground'),
      content: (
        <BackgroundPanel
          locale={locale}
          theme={theme}
          section={section}
          change={change}
          mareFull={mareFull}
          own={ownBackgrounds}
          catalog={catalog}
          onDone={onDone}
          flash={flash}
          announce={announce}
          upload={upload}
        />
      ),
    },
    {
      id: 'style',
      label: tStyle(locale, 'tab'),
      content: (
        <ElementStylePanel
          locale={locale}
          theme={theme}
          section={section}
          glassFull={glassFull}
          above={above}
          change={change}
          onDone={onDone}
        />
      ),
    },
    {
      id: 'animation',
      label: t(locale, 'sectionTabAnimation'),
      content: (
        <AnimationPanel
          locale={locale}
          section={section}
          part={part}
          onPart={onPart}
          change={change}
          onDone={onDone}
          flash={flash}
          announce={announce}
        />
      ),
    },
  ];

  return (
    <InspectorTabs
      header={
        <InspectorHeader
          kicker={t(locale, 'sectionKicker')}
          title={section.name}
          closeLabel={t(locale, 'navClose')}
          onClose={onClose}
        />
      }
      label={t(locale, 'sectionPanels')}
      selected={tab}
      onSelect={onTab}
      tabs={tabs}
    />
  );
}
