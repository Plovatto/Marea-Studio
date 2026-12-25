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

export const GROUPS_KEY = 'marea.editor.appearanceGroups';

export const APPEARANCE_GROUPS = [
  'kits',
  'colors',
  'fonts',
  'buttons',
  'cards',
  'corners',
  'purpose',
] as const;
export type AppearanceGroup = (typeof APPEARANCE_GROUPS)[number];

export type OpenGroups = Readonly<Record<AppearanceGroup, boolean>>;

export const DEFAULT_GROUPS: OpenGroups = {
  kits: true,
  colors: true,
  fonts: true,
  buttons: false,
  cards: false,
  corners: false,
  purpose: false,
};

export function parseGroups(raw: string | null): OpenGroups {
  if (raw === null) return DEFAULT_GROUPS;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch {
    return DEFAULT_GROUPS;
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return DEFAULT_GROUPS;
  const stored = new Map<string, unknown>(Object.entries(parsed));
  const pick = (group: AppearanceGroup) => {
    const value = stored.get(group);
    return typeof value === 'boolean' ? value : DEFAULT_GROUPS[group];
  };
  return {
    kits: pick('kits'),
    colors: pick('colors'),
    fonts: pick('fonts'),
    buttons: pick('buttons'),
    cards: pick('cards'),
    corners: pick('corners'),
    purpose: pick('purpose'),
  };
}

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

export const TOOL_RAIL = 78;
const SCROLLBAR_ROOM = 14;
export const CANVAS_MIN =
  Math.ceil(MIN_ZOOM * DEVICE_WIDTHS.desktop) + FRAME_MARGIN + SCROLLBAR_ROOM;

interface PanelSize {
  readonly width: number;
  readonly range: PanelRange;
}

function panelStyle(panel: PanelSize, besides: number) {
  const room = `calc(100% - ${String(TOOL_RAIL + CANVAS_MIN + besides)}px)`;
  return {
    flex: `0 0 ${String(panel.width)}px`,
    minWidth: panel.range.min,
    maxWidth: `max(${String(panel.range.min)}px, ${room})`,
  };
}

export const panelStyles = (
  left: PanelSize,
  right: PanelSize,
  shown: Readonly<Record<'left' | 'right', boolean>>,
) => ({
  left: panelStyle(left, shown.right ? right.range.min : 0),
  right: panelStyle(right, shown.left ? left.width : 0),
});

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

export const frameWidthOf = (compact: boolean, device: Device, viewport: number) =>
  compact ? viewport : DEVICE_WIDTHS[device];

const PREVIEW_GUTTER = 48;

export const previewWidthOf = (compact: boolean, device: Device, viewport: number) =>
  compact ? viewport - PREVIEW_GUTTER : DEVICE_WIDTHS[device];
