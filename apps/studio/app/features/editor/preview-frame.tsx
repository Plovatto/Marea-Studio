import { renderSite } from '@marea/blocks';
import { createTranslator, phone, type Locale } from '@marea/i18n';
import type { Site } from '@marea/schema';
import { useEffect, useMemo, useRef, useState } from 'react';
import { DEVICE_WIDTHS, type Device } from './layout-prefs.ts';
import { DeviceSwitch } from './view-controls.tsx';

const t = createTranslator(phone);

interface PreviewFrameProps {
  locale: Locale;
  site: Site;
  device: Device;
  onDevice?: ((device: Device) => void) | undefined;
}

export function PreviewFrame({ locale, site, device, onDevice }: Readonly<PreviewFrameProps>) {
  const holder = useRef<HTMLDivElement>(null);
  const [available, setAvailable] = useState(0);
  const page = useMemo(() => renderSite(site, site.i18n.main, undefined, undefined, true), [site]);
  const width = DEVICE_WIDTHS[device];
  const zoom = available > 0 ? Math.min(1, available / width) : 1;

  useEffect(() => {
    const element = holder.current;
    if (!element) return undefined;
    const observer = new ResizeObserver(() => {
      setAvailable(element.clientWidth);
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, []);

  return (
    <section
      aria-label={t(locale, 'preview')}
      className="flex min-h-0 flex-1 flex-col [&_label]:min-h-11"
    >
      {onDevice ? (
        <div className="flex-none border-b border-line bg-surface px-3 py-2">
          <DeviceSwitch locale={locale} device={device} onChange={onDevice} />
        </div>
      ) : null}
      <div ref={holder} className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto bg-cv">
        <div
          data-testid="preview-frame"
          inert
          style={{ width, zoom }}
          className="mx-auto overflow-clip bg-surface"
        >
          {page}
        </div>
      </div>
    </section>
  );
}
