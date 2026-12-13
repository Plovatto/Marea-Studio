import { createTranslator, studio, type Locale } from '@marea/i18n';
import {
  fontsMissingGlyphs,
  needsLatinExt,
  THEME_FONT_KEYS,
  type Site,
  type ThemeFontKey,
} from '@marea/schema';
import { Button } from '@marea/ui';
import { useState } from 'react';
import { FontPicker } from './font-picker.tsx';

const t = createTranslator(studio);

const TEXT_KEYS = {
  fontHeading: { label: 'fontHeading', warning: 'fontWarningHeading', change: 'fontChangeHeading' },
  fontBody: { label: 'fontBody', warning: 'fontWarningBody', change: 'fontChangeBody' },
} as const;

interface FontFieldsProps {
  locale: Locale;
  theme: Site['theme'];
  i18n: Site['i18n'];
  onChange: (key: ThemeFontKey, font: string) => void;
}

export function FontFields({ locale, theme, i18n, onChange }: Readonly<FontFieldsProps>) {
  const [open, setOpen] = useState<ThemeFontKey>();

  return (
    <>
      {fontsMissingGlyphs({ theme, i18n }).map((key) => (
        <div key={key} role="alert" className="grid gap-2 rounded-lg border-2 border-ink p-3">
          <p className="text-sm">{t(locale, TEXT_KEYS[key].warning, { font: theme[key] })}</p>
          <Button
            size="sm"
            onClick={() => {
              setOpen(key);
            }}
          >
            {t(locale, TEXT_KEYS[key].change)}
          </Button>
        </div>
      ))}
      {THEME_FONT_KEYS.map((key) => (
        <FontPicker
          key={key}
          locale={locale}
          label={t(locale, TEXT_KEYS[key].label)}
          value={theme[key]}
          blocked={needsLatinExt(i18n)}
          open={open === key}
          onOpenChange={(next) => {
            setOpen(next ? key : undefined);
          }}
          onChange={(font) => {
            onChange(key, font);
          }}
        />
      ))}
    </>
  );
}
