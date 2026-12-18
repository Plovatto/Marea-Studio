export const PANEL_MIN = 240;
export const PANEL_MAX = 400;
export const PANEL_DEFAULT = 320;
export const PANEL_STEP = 16;
export const PANEL_BIG_STEP = 64;

export const THEMES = ['system', 'light', 'dark'] as const;
export type ThemeChoice = (typeof THEMES)[number];

export const DEVICES = ['desktop', 'tablet', 'phone'] as const;
export type Device = (typeof DEVICES)[number];

export const DEVICE_WIDTHS: Record<Device, number | undefined> = {
  desktop: undefined,
  tablet: 768,
  phone: 390,
};

export const KEYS = {
  width: 'marea.editor.panelWidth',
  collapsed: 'marea.editor.panelCollapsed',
  theme: 'marea.editor.theme',
} as const;

export const clampWidth = (value: number) =>
  Math.min(PANEL_MAX, Math.max(PANEL_MIN, Math.round(value)));

export function parseWidth(raw: string | null) {
  if (raw === null || !/^\d{1,4}$/.test(raw)) return PANEL_DEFAULT;
  const value = Number(raw);
  return value >= PANEL_MIN && value <= PANEL_MAX ? value : PANEL_DEFAULT;
}

export const parseCollapsed = (raw: string | null) => raw === 'true';

export function parseTheme(raw: string | null): ThemeChoice {
  return THEMES.find((theme) => theme === raw) ?? 'system';
}

export function readStored(key: string) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStored(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    return;
  }
}

export function panelColumns(collapsed: boolean, width: number, inspector: boolean) {
  const left = collapsed ? 0 : width;
  return `${String(left)}px minmax(0, 1fr)${inspector ? ' 20rem' : ''}`;
}
