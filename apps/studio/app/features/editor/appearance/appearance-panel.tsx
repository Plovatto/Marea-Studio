import { StylePreview } from '@marea/blocks';
import { createTranslator, studio, type Locale } from '@marea/i18n';
import { chosenStyle, type CustomLookKind, type Site } from '@marea/schema';
import { ChoiceGrid } from '@marea/ui';
import { useId } from 'react';
import { AccordionGroup } from '../shared/index.ts';
import { tStyle } from '../element-style/index.ts';
import type { AppearanceGroup, OpenGroups } from '../shared/index.ts';
import {
  ButtonFields,
  CardFields,
  ColorFields,
  CornerFields,
  TitleFields,
  type ThemeChange,
} from './appearance-fields.tsx';
import { CARD_KEYS, READY_STYLE_KEYS, STYLE_KEYS } from './appearance-keys.ts';
import { FontFields } from './font-fields.tsx';
import { matchingReadyStyle, READY_STYLES, type ReadyStyleId } from './ready-styles.ts';
import type { OwnCatalog } from './style-catalog.tsx';

const t = createTranslator(studio);

type Theme = Site['theme'];

interface AppearancePanelProps {
  locale: Locale;
  theme: Theme;
  customStyles: Site['customStyles'];
  catalog: OwnCatalog;
  i18n: Site['i18n'];
  groups: OpenGroups;
  onToggleGroup: (group: AppearanceGroup) => void;
  onChange: ThemeChange;
  onReadyStyle: (id: ReadyStyleId) => void;
  onStyle: (() => void) | undefined;
  onFonts: (
    heading: Theme['fontHeading'],
    body: Theme['fontBody'],
    weight: Theme['headingWeight'],
  ) => void;
  onDone: () => void;
}

export function AppearancePanel({
  locale,
  theme,
  customStyles,
  catalog,
  i18n,
  groups,
  onToggleGroup,
  onChange,
  onReadyStyle,
  onStyle,
  onFonts,
  onDone,
}: Readonly<AppearancePanelProps>) {
  const group = (id: AppearanceGroup, title: string, hint?: string) => ({
    title,
    hint,
    open: groups[id],
    onToggle: () => {
      onToggleGroup(id);
    },
  });
  const previewText = {
    title: t(locale, 'previewTitle'),
    body: t(locale, 'previewBody'),
    action: t(locale, 'previewAction'),
  };

  const styleHintId = useId();
  const styled = { theme, customStyles };
  const ownName = (kind: CustomLookKind) => chosenStyle(styled, kind)?.name;

  return (
    <div className="flex flex-col gap-2.5" onBlur={onDone}>
      <AccordionGroup {...group('kits', t(locale, 'readyStyles'), t(locale, 'readyStylesHint'))}>
        <ChoiceGrid<ReadyStyleId | ''>
          label={t(locale, 'readyStyles')}
          look="kit"
          value={matchingReadyStyle(theme) ?? ''}
          options={READY_STYLES.map((entry) => ({
            value: entry.id,
            label: t(locale, READY_STYLE_KEYS[entry.id]),
            preview: <StylePreview part="page" theme={{ ...theme, ...entry.theme }} />,
          }))}
          onChange={(value) => {
            if (value) onReadyStyle(value);
          }}
        />
      </AccordionGroup>
      <AccordionGroup {...group('colors', t(locale, 'groupColors'))}>
        <ColorFields
          locale={locale}
          theme={theme}
          previewText={previewText}
          onChange={onChange}
          onDone={onDone}
        />
      </AccordionGroup>
      <AccordionGroup
        {...group('fonts', t(locale, 'groupFonts'), `${theme.fontHeading} + ${theme.fontBody}`)}
      >
        <FontFields
          locale={locale}
          theme={theme}
          i18n={i18n}
          onChange={(key, font) => {
            onChange(key, font);
          }}
          onPair={onFonts}
        />
        <TitleFields locale={locale} theme={theme} onChange={onChange} />
      </AccordionGroup>
      <AccordionGroup
        {...group(
          'buttons',
          t(locale, 'groupButtons'),
          ownName('buttons') ?? t(locale, STYLE_KEYS[theme.button]),
        )}
      >
        <ButtonFields
          locale={locale}
          theme={theme}
          customStyles={customStyles}
          catalog={catalog}
          onChange={onChange}
        />
      </AccordionGroup>
      <AccordionGroup
        {...group(
          'cards',
          t(locale, 'groupCards'),
          ownName('cards') ?? t(locale, CARD_KEYS[theme.card]),
        )}
      >
        <CardFields
          locale={locale}
          theme={theme}
          customStyles={customStyles}
          catalog={catalog}
          onChange={onChange}
        />
      </AccordionGroup>
      <AccordionGroup {...group('corners', t(locale, 'corners'))}>
        <CornerFields locale={locale} theme={theme} onChange={onChange} />
      </AccordionGroup>
      <section className="grid gap-2 rounded-[14px] border border-line bg-surface p-3.5">
        <p id={styleHintId} className="text-xs leading-[1.45] text-muted">
          {tStyle(locale, onStyle ? 'shortcutHint' : 'shortcutNone')}
        </p>
        <button
          type="button"
          aria-disabled={onStyle ? undefined : true}
          aria-describedby={styleHintId}
          className="min-h-11 rounded-[11px] border border-line bg-panel px-3 text-[13px] font-semibold focus-visible:outline-2 focus-visible:outline-ink aria-disabled:opacity-50"
          onClick={() => {
            onStyle?.();
          }}
        >
          {tStyle(locale, 'shortcut')}
        </button>
      </section>
    </div>
  );
}
