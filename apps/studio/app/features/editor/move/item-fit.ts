import { offsetScale, paintOffset } from '@marea/blocks';
import { LIMITS, type Offset } from '@marea/schema';
import { ORIGIN, type MoveRange } from './part-move.ts';

const FIT_WIDTHS = [320, 390, 600, 820, 1200] as const;

export interface Fit {
  scale: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const FAR_AWAY = '-100000px';

const bounded = (value: number) => Math.min(LIMITS.offset, Math.max(-LIMITS.offset, value));

export function fitRange(fits: readonly Fit[], start: Offset): MoveRange {
  if (fits.length === 0) return { min: start, max: start };
  let minX: number = -LIMITS.offset;
  let maxX: number = LIMITS.offset;
  let minY: number = -LIMITS.offset;
  let maxY: number = LIMITS.offset;
  for (const fit of fits) {
    minX = Math.max(minX, Math.ceil(-fit.left / fit.scale));
    maxX = Math.min(maxX, Math.floor(fit.right / fit.scale));
    minY = Math.max(minY, Math.ceil(-fit.top));
    maxY = Math.min(maxY, Math.floor(fit.bottom));
  }
  return {
    min: { x: bounded(Math.min(minX, start.x)), y: bounded(Math.min(minY, start.y)) },
    max: { x: bounded(Math.max(maxX, start.x)), y: bounded(Math.max(maxY, start.y)) },
  };
}

function cancelMotion(element: HTMLElement) {
  if (typeof element.getAnimations !== 'function') return;
  for (const animation of element.getAnimations({ subtree: true })) animation.cancel();
}

function fitAt(site: HTMLElement, section: HTMLElement, index: number, width: number) {
  const shell = site.cloneNode(false) as HTMLElement;
  const { style } = shell;
  style.setProperty('position', 'absolute');
  style.setProperty('left', FAR_AWAY);
  style.setProperty('top', '0');
  style.setProperty('width', `${String(width)}px`);
  style.setProperty('visibility', 'hidden');
  style.setProperty('pointer-events', 'none');
  const copy = section.cloneNode(true) as HTMLElement;
  copy.removeAttribute('id');
  shell.appendChild(copy);
  document.body.appendChild(shell);
  try {
    const card = copy.querySelectorAll<HTMLElement>('.mb-grid > li')[index];
    if (!card) return undefined;
    paintOffset(card, ORIGIN);
    cancelMotion(copy);
    const around = copy.getBoundingClientRect();
    const box = card.getBoundingClientRect();
    return {
      scale: offsetScale(width),
      left: box.left - around.left,
      right: around.right - box.right,
      top: box.top - around.top,
      bottom: around.bottom - box.bottom,
    } satisfies Fit;
  } finally {
    shell.remove();
  }
}

export function measureFits(section: HTMLElement, index: number): Fit[] {
  const site = section.closest<HTMLElement>('.mb-site');
  if (!site) return [];
  return FIT_WIDTHS.flatMap((width) => fitAt(site, section, index, width) ?? []);
}
