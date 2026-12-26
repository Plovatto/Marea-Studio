import {
  chrome,
  createTranslator,
  elementStyle,
  SECTION_NAME_KEYS,
  studio,
  templates,
  type Locale,
} from '@marea/i18n';
import { LIMITS, type Site } from '@marea/schema';
import { Button, Field, Select } from '@marea/ui';
import { memo, useState } from 'react';
import { SECTION_TYPES, type Section, type SectionType } from '../../lib/sections.ts';
import { TYPE_KEYS } from './background-panel.tsx';
import { MoveButtons } from './move-buttons.tsx';
import { NAV_ID } from './nav-selection.ts';

const t = createTranslator(studio);
const tChrome = createTranslator(chrome);
const sectionName = createTranslator(templates);
const tStyle = createTranslator(elementStyle);

export interface SectionActions {
  add: (type: SectionType) => void;
  select: (id: string | null) => void;
  move: (id: string, to: number) => void;
  rename: (id: string, name: string) => void;
  toggle: (id: string) => void;
  remove: (id: string) => void;
  duplicate: (id: string) => void;
  reveal: (id: string) => void;
}

interface SectionListProps {
  locale: Locale;
  sections: Site['sections'];
  selectedId: string | null;
  actions: SectionActions;
}

function AddSection({ locale, sections, actions }: Readonly<Omit<SectionListProps, 'selectedId'>>) {
  if (sections.length >= LIMITS.sections) {
    return <p className="text-sm">{t(locale, 'sectionLimit', { max: LIMITS.sections })}</p>;
  }
  return (
    <Select<SectionType | ''>
      label={t(locale, 'addSection')}
      value=""
      options={[
        { value: '', label: '—' },
        ...SECTION_TYPES.map((type) => ({
          value: type,
          label: sectionName(locale, SECTION_NAME_KEYS[type]),
        })),
      ]}
      onChange={(type) => {
        if (type) actions.add(type);
      }}
    />
  );
}

function NameField({
  locale,
  section,
  actions,
}: Readonly<{ locale: Locale; section: Section; actions: SectionActions }>) {
  return (
    <Field
      key={section.name}
      label={t(locale, 'sectionNameLabel')}
      defaultValue={section.name}
      maxLength={LIMITS.sectionName}
      onBlur={(event) => {
        actions.rename(section.id, event.target.value);
        event.target.value = section.name;
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur();
      }}
    />
  );
}

const sameRows = (before: Site['sections'], after: Site['sections']) =>
  before.length === after.length &&
  before.every((section, index) => {
    const other = after[index];
    return (
      section.id === other?.id && section.name === other.name && section.hidden === other.hidden
    );
  });

const sameList = (before: SectionListProps, after: SectionListProps) =>
  before.locale === after.locale &&
  before.selectedId === after.selectedId &&
  before.actions === after.actions &&
  sameRows(before.sections, after.sections);

export const SectionList = memo(function SectionList({
  locale,
  sections,
  selectedId,
  actions,
}: Readonly<SectionListProps>) {
  const [dragged, setDragged] = useState<string | null>(null);

  return (
    <div className="grid content-start gap-3">
      <div className="grid gap-0.5">
        <h2 className="font-semibold">{t(locale, 'sections')}</h2>
        <p className="text-[11.5px] text-muted">{tChrome(locale, 'dragHint')}</p>
      </div>
      <button
        type="button"
        data-nav-row
        aria-pressed={selectedId === NAV_ID}
        onClick={() => {
          actions.select(selectedId === NAV_ID ? null : NAV_ID);
        }}
        className="flex items-center gap-1.5 rounded-[10px] border border-line bg-panel px-1.5 py-[9px] text-left text-[13px] font-medium hover:bg-s3 aria-pressed:border-[#0e6e78] aria-pressed:bg-acbg focus-visible:outline-2 focus-visible:outline-ink"
      >
        <span aria-hidden="true" className="grid w-[22px] place-items-center text-muted">
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <rect x="3" y="5" width="18" height="4" rx="1" />
          </svg>
        </span>
        <span className="flex-1">{t(locale, 'navTitle')}</span>
      </button>
      {sections.length === 0 ? <p className="text-sm">{t(locale, 'noSections')}</p> : null}
      <ol className="grid gap-1.5">
        {sections.map((section, index) => {
          const selected = section.id === selectedId;
          const metaId = `meta-${section.id}`;
          const hideLabel = t(locale, section.hidden ? 'showSection' : 'hideSection');
          return (
            <li
              key={section.id}
              draggable={!selected}
              onDragStart={() => {
                setDragged(section.id);
              }}
              onDragOver={(event) => {
                event.preventDefault();
              }}
              onDrop={(event) => {
                event.preventDefault();
                if (dragged) actions.move(dragged, index);
                setDragged(null);
              }}
              className={`grid gap-1.5 rounded-[10px] border p-1.5 [contain-intrinsic-size:auto_84px] [content-visibility:auto] ${selected ? 'border-action bg-acbg' : 'border-line bg-panel'}`}
            >
              <div className="flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  title={tChrome(locale, 'dragHandle')}
                  className="grid w-[22px] flex-none cursor-grab place-items-center text-muted"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                    <circle cx="9" cy="6" r="1.6" />
                    <circle cx="15" cy="6" r="1.6" />
                    <circle cx="9" cy="12" r="1.6" />
                    <circle cx="15" cy="12" r="1.6" />
                    <circle cx="9" cy="18" r="1.6" />
                    <circle cx="15" cy="18" r="1.6" />
                  </svg>
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-px">
                  <button
                    type="button"
                    aria-pressed={selected}
                    aria-describedby={metaId}
                    onClick={() => {
                      actions.select(selected ? null : section.id);
                      if (!selected) actions.reveal(section.id);
                    }}
                    className="text-left text-[13px] font-medium wrap-anywhere"
                  >
                    {section.name}
                    {section.hidden ? (
                      <span className="font-normal"> ({t(locale, 'hiddenSection')})</span>
                    ) : null}
                  </button>
                  <span id={metaId} className="truncate text-[11.5px] text-muted">
                    {t(locale, TYPE_KEYS[section.background.type])}
                  </span>
                </div>
                <button
                  type="button"
                  aria-label={hideLabel}
                  title={hideLabel}
                  onClick={() => {
                    actions.toggle(section.id);
                  }}
                  className="grid size-7 flex-none place-items-center rounded-[7px] text-muted hover:bg-s3 focus-visible:outline-2 focus-visible:outline-ink focus-visible:outline-solid"
                >
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    aria-hidden="true"
                  >
                    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                    <circle cx="12" cy="12" r="3" />
                    {section.hidden ? <path d="m4 4 16 16" /> : null}
                  </svg>
                </button>
              </div>
              {selected ? <NameField locale={locale} section={section} actions={actions} /> : null}
              <div className="flex flex-wrap gap-1">
                <MoveButtons
                  locale={locale}
                  index={index}
                  total={sections.length}
                  onMove={(to) => {
                    actions.move(section.id, to);
                  }}
                />
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    actions.duplicate(section.id);
                  }}
                >
                  {tStyle(locale, 'duplicateSection')}
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    actions.remove(section.id);
                  }}
                >
                  {t(locale, 'removeSection')}
                </Button>
              </div>
            </li>
          );
        })}
      </ol>
      <AddSection locale={locale} sections={sections} actions={actions} />
    </div>
  );
}, sameList);
