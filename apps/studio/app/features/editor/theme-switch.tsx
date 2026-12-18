import { createTranslator, studio, type Locale } from '@marea/i18n';
import { Segmented } from '@marea/ui';
import { THEMES, type ThemeChoice } from './layout-prefs.ts';

const t = createTranslator(studio);

const THEME_KEYS = {
  system: 'themeSystem',
  light: 'themeLight',
  dark: 'themeDark',
} as const;

interface ThemeSwitchProps {
  locale: Locale;
  theme: ThemeChoice;
  onChange: (theme: ThemeChoice) => void;
}

export function ThemeSwitch({ locale, theme, onChange }: Readonly<ThemeSwitchProps>) {
  return (
    <Segmented
      label={t(locale, 'editorTheme')}
      value={theme}
      onChange={onChange}
      options={THEMES.map((value) => ({ value, label: t(locale, THEME_KEYS[value]) }))}
    />
  );
}
