import { renderSite } from '@marea/blocks';
import type { Site } from '@marea/schema';
import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { DEVICE_WIDTHS, frameZoom, type Device } from './layout-prefs.ts';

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
    const id = (event.target as Element).closest('section.mb-section')?.id ?? null;
    onSelect(id === selectedId ? null : id);
  };

  return (
    <div
      ref={root}
      data-testid="canvas"
      role="presentation"
      onClickCapture={pick}
      className="flex min-h-0 justify-center overflow-auto bg-cv bg-[radial-gradient(var(--marea-dot)_1px,transparent_1px)] bg-[length:18px_18px] px-6 pt-[26px] pb-[130px] [&_[data-selected]]:-outline-offset-4 [&_[data-selected]]:outline-4 [&_[data-selected]]:outline-actx [&_[data-selected]]:outline-solid"
    >
      <div
        data-testid="frame"
        className={`relative flex-none self-start overflow-hidden bg-surface shadow-[0_30px_80px_rgba(20,18,30,0.22)] ${device === 'phone' ? 'rounded-[36px] ring-10 ring-[#1b1a1f]' : 'rounded-2xl ring-1 ring-black/6'}`}
        style={{ width: DEVICE_WIDTHS[device], zoom }}
      >
        {renderSite(site, site.i18n.main)}
      </div>
    </div>
  );
}
