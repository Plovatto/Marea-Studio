export interface PanelRange {
  readonly min: number;
  readonly max: number;
  readonly fallback: number;
  readonly key: string;
}

export const LEFT_PANEL: PanelRange = {
  min: 240,
  max: 560,
  fallback: 332,
  key: 'marea.editor.leftWidth',
};
export const RIGHT_PANEL: PanelRange = {
  min: 280,
  max: 600,
  fallback: 340,
  key: 'marea.editor.rightWidth',
};

export const PANEL_STEP = 16;
export const PANEL_BIG_STEP = 64;

export const CLOSED_KEY = 'marea.editor.panelClosed';

export const DEVICES = ['desktop', 'tablet', 'phone'] as const;
export type Device = (typeof DEVICES)[number];

export const DEVICE_WIDTHS: Record<Device, number> = {
  desktop: 1200,
  tablet: 820,
  phone: 390,
};

const MIN_ZOOM = 0.3;
const FRAME_MARGIN = 52;

export const clampWidth = (value: number, range: PanelRange) =>
  Math.min(range.max, Math.max(range.min, Math.round(value)));

export function parseWidth(raw: string | null, range: PanelRange) {
  if (raw === null || !/^\d{1,4}$/.test(raw)) return range.fallback;
  const value = Number(raw);
  return value >= range.min && value <= range.max ? value : range.fallback;
}

export const parseClosed = (raw: string | null) => raw === 'true';

export const frameZoom = (device: Device, available: number) =>
  Math.min(1, Math.max(MIN_ZOOM, (available - FRAME_MARGIN) / DEVICE_WIDTHS[device]));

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
