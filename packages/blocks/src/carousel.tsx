import type { Locale } from '@marea/i18n';
import { useRef, useState, type KeyboardEvent } from 'react';
import { reducedMotion, useDrag } from './interaction.ts';
import { CardBody, Interactive, regionProps } from './interactive.tsx';
import { translate } from './labels.ts';
import type { Variables } from './theme.ts';
import type { BlockProps } from './types.ts';

const ART_SHADES = 6;

export function nearestCard(starts: readonly number[], scrolled: number) {
  let best = 0;
  starts.forEach((start, index) => {
    if (Math.abs(start - scrolled) < Math.abs((starts[best] ?? 0) - scrolled)) best = index;
  });
  return best;
}

export function stepCard(key: string, current: number, count: number) {
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  if (key === 'ArrowRight') return Math.min(current + 1, count - 1);
  if (key === 'ArrowLeft') return Math.max(current - 1, 0);
  return undefined;
}

export function artShade(index: number): Variables {
  const shade = index % ART_SHADES;
  return {
    '--mb-art-angle': `${String(40 + shade * 50)}deg`,
    '--mb-art-mix': `${String(30 + shade * 12)}%`,
  };
}

export function Carousel({
  section,
  site,
  lang,
}: Readonly<BlockProps<'carousel'> & { lang: Locale }>) {
  const { items } = section;
  const count = items.length;
  const [said, setSaid] = useState('');
  const from = useRef(0);
  const drag = useDrag(
    {
      start: (track) => {
        from.current = track.scrollLeft;
      },
      move: (track, dx) => {
        track.scrollLeft = from.current - dx;
      },
      end: () => undefined,
    },
    (event) => event.pointerType === 'mouse',
  );

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const track = event.currentTarget;
    const cards = Array.from(track.querySelectorAll<HTMLElement>('[data-slide]'));
    const first = cards[0]?.offsetLeft ?? 0;
    const starts = cards.map((card) => card.offsetLeft - first);
    const target = stepCard(event.key, nearestCard(starts, track.scrollLeft), count);
    if (target === undefined) return;
    event.preventDefault();
    event.stopPropagation();
    track.scrollTo({ left: starts[target] ?? 0, behavior: reducedMotion() ? 'auto' : 'smooth' });
    setSaid(translate(lang, 'cards.position', { position: target + 1, total: count }));
  };

  return (
    <Interactive section={section} hint={translate(lang, 'carousel.hint')} said={said}>
      <div
        className="mb-carousel"
        {...regionProps(section, translate(lang, 'carousel.role'))}
        onKeyDown={onKeyDown}
        {...drag}
      >
        <div className="mb-grid">
          {items.map((item, index) => (
            <div
              key={item.id}
              className="mb-card"
              data-style={site.theme.card}
              data-slide=""
              role="group"
              aria-roledescription={translate(lang, 'cards.card')}
              aria-label={translate(lang, 'cards.of', { position: index + 1, total: count })}
            >
              <span className="mb-art" aria-hidden="true" style={artShade(index)} />
              <CardBody item={item} />
            </div>
          ))}
        </div>
      </div>
    </Interactive>
  );
}
