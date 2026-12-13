import { createTranslator, LOCALE_NAMES, studio, type Locale } from '@marea/i18n';
import { Button, Select } from '@marea/ui';
import { Form } from 'react-router';
import { useLocale } from './use-locale.ts';

const t = createTranslator(studio);

const options = Object.entries(LOCALE_NAMES).map(([value, label]) => ({
  value: value as Locale,
  label,
  lang: value,
}));

export function LanguageSelect() {
  const locale = useLocale();

  return (
    <Form method="post" action="/idioma" reloadDocument className="grid gap-3">
      <Select
        key={locale}
        label={t(locale, 'language')}
        name="locale"
        options={options}
        defaultValue={locale}
      />
      <Button type="submit" variant="secondary">
        {t(locale, 'applyLanguage')}
      </Button>
    </Form>
  );
}
