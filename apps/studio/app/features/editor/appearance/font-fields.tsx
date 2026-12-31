import { createTranslator, studio, type Locale } from '@marea/i18n';
import {
  fontsMissingGlyphs,
  FONTS_WITHOUT_LATIN_EXT,
  needsLatinExt,
  THEME_FONT_KEYS,
  type Site,
  type ThemeFontKey,
} from '@marea/schema';
import { Button, ChoiceGrid } from '@marea/ui';
import { useState } from 'react';
import { FontCatalog } from './font-picker.tsx';
import { FONT_PAIRS } from './font-pairs.ts';

const t = createTranslator(studio);

const TEXT_KEYS = {
  fontHeading: {
    label: 'fontHeading',
    target: 'fontTargetHeading',
    warning: 'fontWarningHeading',
    change: 'fontChangeHeading',
  },
  fontBody: {
    label: 'fontBody',
    target: 'fontTargetBody',
    warning: 'fontWarningBody',
    change: 'fontChangeBody',
  },
} as const;

interface FontFieldsProps {
  locale: Locale;
  theme: Site['theme'];
  i18n: Site['i18n'];
  onChange: (key: ThemeFontKey, font: string) => void;
  onPair: (
    heading: Site['theme']['fontHeading'],
    body: Site['theme']['fontBody'],
    weight: Site['theme']['headingWeight'],
  ) => void;
}

const sample = (font: string) => ({ fontFamily: `'${font}'` });

export function FontFields({ locale, theme, i18n, onChange, onPair }: Readonly<FontFieldsProps>) {
  const [target, setTarget] = useState<ThemeFontKey>('fontHeading');
  const blocked = needsLatinExt(i18n);
  const locked = (font: string) => blocked && FONTS_WITHOUT_LATIN_EXT.includes(font);

  return (
    <>
      {fontsMissingGlyphs({ theme, i18n }).map((key) => (
        <div key={key} role="alert" className="grid gap-2 rounded-lg border-2 border-ink p-3">
          <p className="text-sm">{t(locale, TEXT_KEYS[key].warning, { font: theme[key] })}</p>
          <Button
            size="sm"
            onClick={() => {
              setTarget(key);
            }}
          >
            {t(locale, TEXT_KEYS[key].change)}
          </Button>
        </div>
      ))}
      <ChoiceGrid<ThemeFontKey>
        label={t(locale, 'fontTargetQuestion')}
        look="target"
        showLabel
        value={target}
        options={THEME_FONT_KEYS.map((key) => ({
          value: key,
          label: t(locale, TEXT_KEYS[key].target),
          preview: (
            <span
              className="block max-w-full truncate text-[17px] text-ink"
              style={sample(theme[key])}
            >
              {theme[key]}
            </span>
          ),
        }))}
        onChange={setTarget}
      />
      <FontCatalog
        key={target}
        locale={locale}
        label={t(locale, TEXT_KEYS[target].label)}
        value={theme[target]}
        blocked={blocked}
        onChoose={(font) => {
          onChange(target, font);
        }}
      />
      <ChoiceGrid<string>
        label={t(locale, 'fontPairs')}
        look="pair"
        showLabel
        value={
          FONT_PAIRS.find(
            (pair) => pair.heading === theme.fontHeading && pair.body === theme.fontBody,
          )?.key ?? ''
        }
        options={FONT_PAIRS.map((pair) => ({
          value: pair.key,
          label: `${t(locale, pair.key)}: ${pair.heading} + ${pair.body}`,
          disabled: locked(pair.heading) || locked(pair.body),
          preview: (
            <>
              <span
                className="block text-[19px] leading-[1.1] wrap-anywhere text-ink"
                style={{ ...sample(pair.heading), fontWeight: pair.weight }}
              >
                {t(locale, pair.key)}
              </span>
              <span className="block text-[11px] font-normal text-muted" style={sample(pair.body)}>
                {pair.heading} + {pair.body}
              </span>
            </>
          ),
        }))}
        onChange={(key) => {
          const pair = FONT_PAIRS.find((entry) => entry.key === key);
          if (pair) onPair(pair.heading, pair.body, pair.weight);
        }}
      />
    </>
  );
}
