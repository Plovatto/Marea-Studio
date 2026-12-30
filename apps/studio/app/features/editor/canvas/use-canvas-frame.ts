import { useEffect, useRef, useState, type RefObject } from 'react';
import { NAV_ID } from '../nav/index.ts';
import { DEVICE_WIDTHS, frameZoom, type Device } from '../shared/index.ts';

const SKIP_EVENT = 'contentvisibilityautostatechange';

const markSkipped = (event: Event) => {
  if (event.target instanceof HTMLElement && 'skipped' in event) {
    event.target.toggleAttribute('data-skipped', event.skipped === true);
  }
};

const startWidth = (compact: boolean) => (compact ? window.innerWidth : 900);

const widthOf = (compact: boolean, device: Device, available: number) =>
  compact ? available : DEVICE_WIDTHS[device];

const zoomOf = (compact: boolean, device: Device, available: number) =>
  compact ? 1 : frameZoom(device, available);

const slackOf = (compact: boolean) => (compact ? 0 : 4);

interface CanvasFrameOptions {
  compact: boolean;
  device: Device;
  onZoom: (zoom: number) => void;
  selectedId: string | null;
  frame: RefObject<HTMLDivElement | null>;
}

export function useCanvasFrame({
  compact,
  device,
  onZoom,
  selectedId,
  frame,
}: Readonly<CanvasFrameOptions>) {
  const root = useRef<HTMLDivElement>(null);
  const [available, setAvailable] = useState(() => startWidth(compact));
  const zoom = zoomOf(compact, device, available);
  const frameWidth = widthOf(compact, device, available);

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const observer = new ResizeObserver(() => {
      setAvailable((current) =>
        Math.abs(element.clientWidth - current) > slackOf(compact) ? element.clientWidth : current,
      );
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [compact]);

  useEffect(() => {
    root.current
      ?.querySelector('header.mb-header')
      ?.toggleAttribute('data-selected', selectedId === NAV_ID);
  }, [selectedId]);

  useEffect(() => {
    onZoom(zoom);
  }, [zoom, onZoom]);

  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    element.addEventListener(SKIP_EVENT, markSkipped, true);
    return () => {
      element.removeEventListener(SKIP_EVENT, markSkipped, true);
    };
  }, [frame]);

  return { root, zoom, frameWidth };
}
