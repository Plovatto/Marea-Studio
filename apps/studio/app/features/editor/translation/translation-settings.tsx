import { createTranslator, LOCALE_NAMES, translation, type Locale } from '@marea/i18n';
import {
  LANGUAGES,
  LIMITS,
  translationConfigSchema,
  TRANSLATION_SWITCHERS,
  type Language,
  type TranslationConfig,
} from '@marea/schema';
import { Segmented, TextArea } from '@marea/ui';
import { useState } from 'react';

const t = createTranslator(translation);

const SWITCHER_LABELS = { top: 'switcherTop', footer: 'switcherFooter' } as const;

interface SettingsProps {
  locale: Locale;
  main: Language;
  config: TranslationConfig;
  onChange: (config: TranslationConfig) => void;
}

const termsOf = (text: string) =>
  text
    .split('\n')
    .map((term) => term.trim())
    .filter((term) => term !== '');

function Glossary({ locale, config, onChange }: Readonly<Omit<SettingsProps, 'main'>>) {
  const [draft, setDraft] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  return (
    <TextArea
      label={t(locale, 'glossaryLabel')}
      hint={t(locale, 'glossaryHint', { max: LIMITS.glossary, length: LIMITS.glossaryTerm })}
      error={invalid ? t(locale, 'glossaryInvalid') : undefined}
      rows={4}
      value={draft ?? config.doNotTranslate.join('\n')}
      onChange={(event) => {
        setDraft(event.target.value);
      }}
      onBlur={() => {
        if (draft === null) return;
        const next = { ...config, doNotTranslate: termsOf(draft) };
        const valid = translationConfigSchema.safeParse(next).success;
        setInvalid(!valid);
        if (!valid) return;
        setDraft(null);
        onChange(next);
      }}
    />
  );
}

export function TranslationSettings({ locale, main, config, onChange }: Readonly<SettingsProps>) {
  const full = config.languages.length >= LIMITS.translationLanguages;
  const toggle = (language: Language, on: boolean) => {
    const languages = on
      ? [...config.languages, language]
      : config.languages.filter((chosen) => chosen !== language);
    onChange({ ...config, languages });
  };
  return (
    <div className="grid gap-3">
      <p className="text-muted">{t(locale, 'mainLanguage', { language: LOCALE_NAMES[main] })}</p>
      <fieldset className="grid gap-2">
        <legend className="font-semibold">{t(locale, 'languagesLegend')}</legend>
        <p className="text-muted">
          {t(locale, 'languagesHint', { max: LIMITS.translationLanguages })}
        </p>
        {LANGUAGES.filter((language) => language !== main).map((language) => {
          const checked = config.languages.includes(language);
          const lastOne = checked && config.languages.length === 1;
          return (
            <label key={language} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={checked}
                disabled={lastOne || (!checked && full)}
                onChange={(event) => {
                  toggle(language, event.target.checked);
                }}
              />
              {LOCALE_NAMES[language]}
            </label>
          );
        })}
        {full ? (
          <p role="status" className="text-muted">
            {t(locale, 'languagesFull', { max: LIMITS.translationLanguages })}
          </p>
        ) : null}
      </fieldset>
      <Segmented
        label={t(locale, 'switcherLabel')}
        showLabel
        value={config.switcher}
        options={TRANSLATION_SWITCHERS.map((value) => ({
          value,
          label: t(locale, SWITCHER_LABELS[value]),
        }))}
        onChange={(switcher) => {
          onChange({ ...config, switcher });
        }}
      />
      <Glossary locale={locale} config={config} onChange={onChange} />
    </div>
  );
}
