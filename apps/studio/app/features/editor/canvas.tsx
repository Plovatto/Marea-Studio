import { renderSite } from '@marea/blocks';
import type { Site } from '@marea/schema';
import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { NAV_ID } from './nav-selection.ts';
import { DEVICE_WIDTHS, frameZoom, type Device } from './layout-prefs.ts';

const FLAT_FRAME =
  'rounded-2xl shadow-[0_30px_80px_rgba(20,18,30,0.22),0_0_0_1px_rgba(0,0,0,0.06)]';

const FRAME_CLASSES = {
  desktop: FLAT_FRAME,
  tablet: FLAT_FRAME,
  phone:
    'rounded-[36px] shadow-[0_30px_80px_rgba(20,18,30,0.22),0_0_0_1px_rgba(0,0,0,0.06),0_0_0_10px_#1b1a1f]',
} as const satisfies Record<Device, string>;

interface CanvasProps {
  site: Site;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  device: Device;
  onZoom: (zoom: number) => void;
}

export function Canvas({ site, selectedId, onSelect, device, onZoom }: Readonly<CanvasProps>) {
  const root = useRef<HTMLDivElement>(null);
  const [available, setAvailable] = useState(900);
  const zoom = frameZoom(device, available);

  useEffect(() => {
    for (const section of root.current?.querySelectorAll('section.mb-section') ?? []) {
      section.toggleAttribute('data-selected', section.id === selectedId);
    }
    root.current
      ?.querySelector('header.mb-header')
      ?.toggleAttribute('data-selected', selectedId === NAV_ID);
  });

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const observer = new ResizeObserver(() => {
      setAvailable((current) =>
        Math.abs(element.clientWidth - current) > 4 ? element.clientWidth : current,
      );
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    onZoom(zoom);
  }, [zoom, onZoom]);

  const pick = (event: MouseEvent) => {
    event.preventDefault();
    const target = event.target as Element;
    const id =
      target.closest('section.mb-section')?.id ??
      (target.closest('header.mb-header') ? NAV_ID : null);
    onSelect(id === selectedId ? null : id);
  };

  return (
    <div
      ref={root}
      data-testid="canvas"
      role="presentation"
      onClickCapture={pick}
      className="flex min-h-0 justify-center overflow-auto bg-cv bg-[radial-gradient(var(--marea-dot)_1px,transparent_1px)] bg-[length:18px_18px] px-6 pt-[26px] pb-[130px] [&_[data-selected]]:-outline-offset-2 [&_[data-selected]]:outline-2 [&_[data-selected]]:outline-[#0e6e78] [&_[data-selected]]:outline-solid"
    >
      <div
        data-testid="frame"
        className={`relative flex-none self-start overflow-hidden bg-surface ${FRAME_CLASSES[device]}`}
        style={{ width: DEVICE_WIDTHS[device], zoom }}
      >
        {renderSite(site, site.i18n.main)}
      </div>
    </div>
  );
}
