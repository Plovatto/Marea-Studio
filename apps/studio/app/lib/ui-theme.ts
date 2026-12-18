const UI_THEMES = ['light', 'dark'] as const;
export type UiTheme = (typeof UI_THEMES)[number];

export const UI_THEME_COOKIE = '__Host-marea.theme';

const YEAR_SECONDS = 365 * 24 * 60 * 60;

export const parseUiTheme = (raw: string | null | undefined): UiTheme | null =>
  UI_THEMES.find((theme) => theme === raw) ?? null;

export function chosenUiTheme(cookieHeader: string | null | undefined) {
  const value = new RegExp(`(?:^|;\\s*)${UI_THEME_COOKIE}=([^;]*)`).exec(cookieHeader ?? '')?.[1];
  return parseUiTheme(value);
}

export const uiThemeCookie = (theme: UiTheme) =>
  `${UI_THEME_COOKIE}=${theme}; Max-Age=${String(YEAR_SECONDS)}; Path=/; Secure; SameSite=Lax`;
