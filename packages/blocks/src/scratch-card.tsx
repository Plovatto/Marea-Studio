import type { Locale } from '@marea/i18n';
import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { useConfetti } from './confetti.tsx';
import { useDrag } from './interaction.ts';
import { Interactive } from './interactive.tsx';
import { translate } from './labels.ts';
import { useBlockTabStop } from './marks.tsx';
import type { BlockProps } from './types.ts';

const BRUSH = 26;
const CHECK_EVERY = 12;
const REVEAL_SHARE = 0.5;
const SAMPLE_STRIDE = 160;
const DENSITY = 2;
const LABEL_SIZE = 0.2;
export const COVER_STOPS = ['#C9C6CF', '#EFEDF2', '#A9A6B0'] as const;
export const COVER_INK = '#55525C';

export function clearedShare(alpha: Uint8ClampedArray) {
  let clear = 0;
  let total = 0;
  for (let index = 3; index < alpha.length; index += SAMPLE_STRIDE) {
    total += 1;
    if (alpha[index] === 0) clear += 1;
  }
  return total === 0 ? 0 : clear / total;
}

const brushOf = (canvas: HTMLCanvasElement) =>
  canvas.getContext('2d', { willReadFrequently: true });

function paintCover(canvas: HTMLCanvasElement, label: string) {
  const context = brushOf(canvas);
  if (!context) return false;
  const width = canvas.offsetWidth;
  const height = canvas.offsetHeight;
  canvas.width = width * DENSITY;
  canvas.height = height * DENSITY;
  const fill = context.createLinearGradient(0, 0, canvas.width, canvas.height);
  COVER_STOPS.forEach((stop, index) => {
    fill.addColorStop(index / (COVER_STOPS.length - 1), stop);
  });
  context.globalCompositeOperation = 'source-over';
  context.fillStyle = fill;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = COVER_INK;
  context.font = `600 ${String(Math.round(height * LABEL_SIZE))}px Inter, system-ui, sans-serif`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(label, canvas.width / 2, canvas.height / 2);
  return true;
}

export function ScratchCard({
  section,
  lang,
}: Readonly<BlockProps<'scratch_card'> & { lang: Locale }>) {
  const { reveal: prize } = section.content;
  const [revealed, setRevealed] = useState(false);
  const [flat, setFlat] = useState(false);
  const cover = useRef<HTMLCanvasElement>(null);
  const strokes = useRef(0);
  const tabStop = useBlockTabStop();
  const { burst, layer } = useConfetti();
  const label = translate(lang, 'scratch.cover');

  useLayoutEffect(() => {
    const canvas = cover.current;
    if (!canvas || revealed) return undefined;
    const draw = () => {
      strokes.current = 0;
      setFlat(!paintCover(canvas, label));
    };
    draw();
    if (typeof ResizeObserver !== 'function') return undefined;
    let width = canvas.offsetWidth;
    const observer = new ResizeObserver(() => {
      if (canvas.offsetWidth === width) return;
      width = canvas.offsetWidth;
      draw();
    });
    observer.observe(canvas);
    return () => {
      observer.disconnect();
    };
  }, [label, revealed]);

  const show = () => {
    if (revealed) return;
    setRevealed(true);
    burst();
  };

  const scratch = (element: HTMLElement, event: PointerEvent) => {
    const canvas = element as HTMLCanvasElement;
    const context = brushOf(canvas);
    const box = canvas.getBoundingClientRect();
    if (!context || box.width === 0) {
      show();
      return;
    }
    const scale = canvas.width / box.width;
    context.globalCompositeOperation = 'destination-out';
    context.beginPath();
    context.arc(
      (event.clientX - box.left) * scale,
      (event.clientY - box.top) * scale,
      BRUSH * scale,
      0,
      Math.PI * 2,
    );
    context.fill();
    strokes.current += 1;
    if (strokes.current % CHECK_EVERY !== 0) return;
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    if (clearedShare(data) > REVEAL_SHARE) show();
  };

  const drag = useDrag({
    start: scratch,
    move: (canvas, _dx, _dy, event) => {
      scratch(canvas, event);
    },
    end: () => undefined,
  });

  return (
    <Interactive
      section={section}
      hint={translate(lang, revealed ? 'scratch.won' : 'scratch.hint')}
      said={revealed ? translate(lang, 'scratch.revealed', { prize }) : ''}
    >
      <div className="mb-items mb-scratch-area">
        <div className="mb-scratch" data-revealed={revealed || undefined}>
          <span className="mb-scratch-prize" aria-hidden={revealed ? undefined : true}>
            {prize}
          </span>
          <canvas
            ref={cover}
            className="mb-scratch-cover"
            aria-hidden="true"
            data-flat={flat || undefined}
            {...(revealed ? {} : drag)}
          />
          <button
            type="button"
            className="mb-scratch-key"
            aria-label={translate(lang, revealed ? 'scratch.done' : 'scratch.label')}
            data-control=""
            aria-disabled={revealed || undefined}
            tabIndex={tabStop === undefined ? -1 : undefined}
            onClick={show}
          />
        </div>
        {layer}
      </div>
    </Interactive>
  );
}
