import { createTranslator, studio, type Locale } from '@marea/i18n';
import { Segmented } from '@marea/ui';
import type { ReactNode } from 'react';
import type { UiTheme } from '../../../lib/ui-theme.ts';
import { DEVICES, type Device } from './layout-prefs.ts';

const t = createTranslator(studio);

const DEVICE_KEYS = {
  desktop: 'deviceDesktop',
  tablet: 'deviceTablet',
  phone: 'devicePhone',
} as const;

export const BAR_BUTTON =
  'grid size-[39px] flex-none place-items-center rounded-[11px] border border-line bg-surface text-ink hover:bg-s3 disabled:opacity-40 aria-pressed:bg-acbg aria-pressed:text-actx focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ink focus-visible:outline-solid';

export function Icon({ children, size = 16 }: Readonly<{ children: ReactNode; size?: number }>) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

const DEVICE_ICONS: Record<Device, ReactNode> = {
  desktop: (
    <Icon>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M8 20h8M12 16v4" />
    </Icon>
  ),
  tablet: (
    <Icon>
      <rect x="5" y="3" width="14" height="18" rx="2" />
      <path d="M11 18h2" />
    </Icon>
  ),
  phone: (
    <Icon>
      <rect x="7" y="3" width="10" height="18" rx="2" />
      <path d="M11 18h2" />
    </Icon>
  ),
};

interface DeviceSwitchProps {
  locale: Locale;
  device: Device;
  onChange: (device: Device) => void;
}

export function DeviceSwitch({ locale, device, onChange }: Readonly<DeviceSwitchProps>) {
  return (
    <Segmented
      label={t(locale, 'devicePreview')}
      value={device}
      onChange={onChange}
      options={DEVICES.map((value) => ({
        value,
        label: t(locale, DEVICE_KEYS[value]),
        icon: DEVICE_ICONS[value],
      }))}
    />
  );
}

interface ThemeToggleProps {
  locale: Locale;
  theme: UiTheme;
  onToggle: () => void;
}

export function ThemeToggle({ locale, theme, onToggle }: Readonly<ThemeToggleProps>) {
  const label = t(locale, theme === 'dark' ? 'themeToLight' : 'themeToDark');
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onToggle}
      className={BAR_BUTTON}
    >
      {theme === 'dark' ? (
        <Icon size={17}>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </Icon>
      ) : (
        <Icon size={17}>
          <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
        </Icon>
      )}
    </button>
  );
}

export const PAGE_ICON = (
  <Icon>
    <path d="M12 3 3 8l9 5 9-5-9-5Z" />
    <path d="m3 13 9 5 9-5" />
  </Icon>
);

export const ADD_ICON = (
  <Icon>
    <rect x="3" y="3" width="18" height="18" rx="5" />
    <path d="M12 8v8M8 12h8" />
  </Icon>
);

export const APPS_ICON = (
  <Icon>
    <rect x="3" y="3" width="7" height="7" rx="2" />
    <rect x="14" y="3" width="7" height="7" rx="2" />
    <rect x="3" y="14" width="7" height="7" rx="2" />
    <rect x="14" y="14" width="7" height="7" rx="2" />
  </Icon>
);

export const ASSISTANT_ICON = (
  <Icon>
    <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z" />
    <path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z" />
  </Icon>
);

export const APPEARANCE_ICON = (
  <Icon>
    <path d="M12 3a9 9 0 1 0 0 18c1.4 0 2-1 2-2 0-1.6-1.6-2 0-3.4.8-.7 2-.6 3.2-.6A3.8 3.8 0 0 0 21 11.2 8.6 8.6 0 0 0 12 3Z" />
    <circle cx="7.5" cy="11" r="1.2" />
    <circle cx="11" cy="7.2" r="1.2" />
    <circle cx="15.5" cy="8.2" r="1.2" />
  </Icon>
);

export const SITE_ICON = (
  <Icon>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
  </Icon>
);
