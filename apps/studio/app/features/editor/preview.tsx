import type { Locale } from '@marea/i18n';
import { createTranslator, studio } from '@marea/i18n';
import type { Site } from '@marea/schema';
import { Segmented } from '@marea/ui';
import { useState } from 'react';
import { Canvas } from './canvas.tsx';
import { DEVICES, DEVICE_WIDTHS, type Device } from './layout-prefs.ts';

const t = createTranslator(studio);

const DEVICE_KEYS = {
  desktop: 'deviceDesktop',
  tablet: 'deviceTablet',
  phone: 'devicePhone',
} as const;

interface PreviewProps {
  locale: Locale;
  site: Site;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
}

export function Preview({ locale, site, selectedId, onSelect }: Readonly<PreviewProps>) {
  const [device, setDevice] = useState<Device>('desktop');
  return (
    <div className="grid min-h-0 grid-rows-[auto_1fr]">
      <div className="flex justify-center border-b border-line px-4 py-2">
        <Segmented
          label={t(locale, 'devicePreview')}
          value={device}
          onChange={setDevice}
          options={DEVICES.map((value) => ({ value, label: t(locale, DEVICE_KEYS[value]) }))}
        />
      </div>
      <Canvas
        site={site}
        selectedId={selectedId}
        onSelect={onSelect}
        width={DEVICE_WIDTHS[device]}
      />
    </div>
  );
}
