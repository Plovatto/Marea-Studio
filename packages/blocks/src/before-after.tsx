import type { Locale } from '@marea/i18n';
import { useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { comparePaint } from './colors.ts';
import { useImageSrc } from './images.ts';
import { useDrag } from './interaction.ts';
import { Interactive } from './interactive.tsx';
import { translate } from './labels.ts';
import { useBlockTabStop } from './marks.tsx';
import type { Variables } from './theme.ts';
import type { BlockProps } from './types.ts';
import { usePalette } from './use-palette.ts';

const END = 100;
const STEP = 5;
const PAGE = 20;

const clamp = (value: number) => Math.min(END, Math.max(0, Math.round(value)));

const KEY_STEPS: Readonly<Record<string, (current: number) => number>> = {
  ArrowRight: (current) => current + STEP,
  ArrowUp: (current) => current + STEP,
  ArrowLeft: (current) => current - STEP,
  ArrowDown: (current) => current - STEP,
  PageUp: (current) => current + PAGE,
  PageDown: (current) => current - PAGE,
  Home: () => 0,
  End: () => END,
};

export function stepPosition(key: string, current: number) {
  const step = KEY_STEPS[key];
  return step ? clamp(step(current)) : undefined;
}

export const positionAt = (clientX: number, box: Readonly<{ left: number; width: number }>) =>
  clamp(((clientX - box.left) / box.width) * END);

type Image = Readonly<{ key: string; alt: string }>;

function CompareImage({ image }: Readonly<{ image: Image }>) {
  const src = useImageSrc(image.key);
  return <img className="mb-compare-img" src={src} alt={image.alt} draggable={false} />;
}

interface ComparePaneProps {
  side: 'before' | 'after';
  label: string;
  image: Image | undefined;
}

function ComparePane({ side, label, image }: Readonly<ComparePaneProps>) {
  return (
    <div className={`mb-compare-${side}`} data-photo={image ? '' : undefined}>
      {image ? <CompareImage image={image} /> : null}
      <span className="mb-compare-label">{label}</span>
    </div>
  );
}

interface Moved {
  from: number;
  at: number;
}

export function BeforeAfter({
  section,
  site,
  lang,
}: Readonly<BlockProps<'before_after'> & { lang: Locale }>) {
  const { before, after, beforeImage, afterImage, position: start } = section.content;
  const [moved, setMoved] = useState<Moved | null>(null);
  const position = moved?.from === start ? moved.at : start;
  const tabStop = useBlockTabStop();
  const palette = usePalette(section, site.theme);
  const paint = useMemo(
    () => comparePaint(palette, site.theme.accent),
    [palette, site.theme.accent],
  );
  const place = (at: number) => {
    setMoved({ from: start, at });
  };
  const follow = (element: HTMLElement, event: PointerEvent) => {
    const box = element.getBoundingClientRect();
    if (box.width > 0) place(positionAt(event.clientX, box));
  };
  const drag = useDrag({
    start: follow,
    move: (element, _dx, _dy, event) => {
      follow(element, event);
    },
    end: () => undefined,
  });
  const onKeyDown = (event: KeyboardEvent) => {
    const next = stepPosition(event.key, position);
    if (next === undefined) return;
    event.preventDefault();
    event.stopPropagation();
    place(next);
  };
  const style: Variables = {
    '--mb-split': `${String(position)}%`,
    '--mb-shade': paint.shade,
    '--mb-shade-ink': paint.shadeInk,
    '--mb-gold': paint.gold,
    '--mb-gold-ink': paint.goldInk,
  };

  return (
    <Interactive section={section}>
      <div className="mb-items mb-compare" style={style} {...drag}>
        <ComparePane side="before" label={before} image={beforeImage} />
        <ComparePane side="after" label={after} image={afterImage} />
        <div
          className="mb-compare-line"
          role="slider"
          tabIndex={tabStop}
          aria-label={translate(lang, 'compare.label', { before, after })}
          aria-valuemin={0}
          aria-valuemax={END}
          aria-valuenow={position}
          aria-valuetext={new Intl.NumberFormat(lang, { style: 'percent' }).format(position / END)}
          aria-orientation="horizontal"
          onKeyDown={onKeyDown}
        >
          <span className="mb-compare-knob" aria-hidden="true">
            ↔
          </span>
        </div>
      </div>
    </Interactive>
  );
}
