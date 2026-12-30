import { createTranslator, studio, type Locale } from '@marea/i18n';
import { sectionForm, type AnimationPart, type Site } from '@marea/schema';
import type { Section } from '../../lib/sections.ts';
import { AnimationPanel } from './appearance/animation-panel.tsx';
import { BackgroundPanel } from './appearance/background-panel.tsx';
import type { OwnCatalog } from './appearance/index.ts';
import { AppHint, type AppHintView } from './apps/app-hint.tsx';
import type { ApprovedSource } from './apps/approved-testimonials.tsx';
import { BlockFields } from './block-fields.tsx';
import { tStyle } from './element-style/index.ts';
import { ElementStylePanel } from './element-style/element-style-panel.tsx';
import { ItemsPanel } from './items-panel.tsx';
import { PartPosition, placeKey, type Change, type Placing } from './move/index.ts';
import { PANEL } from './nav/index.ts';
import { SectionFields } from './section-fields.tsx';
import { InspectorHeader, InspectorTabs, type UploadImage } from './shared/index.ts';
import { ShowParts } from './show-parts.tsx';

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
          <SectionFields
            locale={locale}
            section={section}
            change={change}
            onDone={onDone}
            fields={form.content}
            values={section.content}
          />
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
    ...(form.maxItems > 0
      ? [
          {
            id: 'items',
            label: t(locale, 'items'),
            content: (
              <ItemsPanel
                locale={locale}
                language={language}
                section={section}
                change={change}
                onDone={onDone}
                announce={announce}
                upload={upload}
                approved={approved}
              />
            ),
          },
        ]
      : []),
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
