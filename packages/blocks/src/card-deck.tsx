import type { Locale } from '@marea/i18n';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { reducedMotion, useDrag } from './interaction.ts';
import { Interactive, regionProps } from './interactive.tsx';
import { translate } from './labels.ts';
import { Text } from './text.tsx';
import type { Variables } from './theme.ts';
import type { BlockProps } from './types.ts';

const FLING_DISTANCE = 110;
const FLING_MS = 260;
const LAST_SHOWN_DEPTH = 3;
const DIRECTIONS: Readonly<Record<string, 1 | -1>> = { ArrowRight: 1, ArrowLeft: -1 };

export const depthOf = (index: number, top: number, count: number) => (index - top + count) % count;

const settle = (card: HTMLElement) => {
  card.style.removeProperty('transform');
  card.style.removeProperty('transition');
};

export function CardDeck({
  section,
  site,
  lang,
}: Readonly<BlockProps<'card_stack'> & { lang: Locale }>) {
  const { items } = section;
  const count = items.length;
  const [top, setTop] = useState(0);
  const [said, setSaid] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const topCard = useRef<HTMLDivElement>(null);
  const current = top % count;

  useEffect(() => {
    const pending = timer;
    return () => {
      clearTimeout(pending.current);
    };
  }, []);

  const fling = (card: HTMLElement, direction: number) => {
    if (timer.current !== undefined) return;
    const following = (current + 1) % count;
    const show = () => {
      timer.current = undefined;
      settle(card);
      setTop(following);
      setSaid(translate(lang, 'cards.position', { position: following + 1, total: count }));
    };
    if (reducedMotion()) {
      show();
      return;
    }
    card.style.transition = 'transform .35s cubic-bezier(.2,.8,.2,1)';
    card.style.transform = `translate(${String(direction * 700)}px, 40px) rotate(${String(direction * 30)}deg)`;
    timer.current = setTimeout(show, FLING_MS);
  };

  const drag = useDrag({
    start: (card) => {
      card.style.transition = 'none';
    },
    move: (card, dx, dy) => {
      card.style.transform = `translate(${dx.toFixed(1)}px, ${(dy * 0.3).toFixed(1)}px) rotate(${(dx * 0.06).toFixed(2)}deg)`;
    },
    end: (card, dx) => {
      if (Math.abs(dx) > FLING_DISTANCE) fling(card, Math.sign(dx));
      else settle(card);
    },
  });

  const onKeyDown = (event: KeyboardEvent) => {
    const direction = DIRECTIONS[event.key];
    if (direction === undefined || !topCard.current) return;
    event.preventDefault();
    event.stopPropagation();
    fling(topCard.current, direction);
  };

  return (
    <Interactive section={section} hint={translate(lang, 'deck.hint')} said={said}>
      <div
        className="mb-items mb-deck"
        {...regionProps(section, translate(lang, 'deck.role'))}
        onKeyDown={onKeyDown}
      >
        {items.map((item, index) => {
          const depth = depthOf(index, current, count);
          const turn = index % 2 ? 1 : -1;
          const style: Variables = { '--mb-depth': depth, '--mb-turn': depth ? turn : 0 };
          return (
            <div
              key={item.id}
              ref={depth === 0 ? topCard : undefined}
              className="mb-card"
              data-style={site.theme.card}
              data-depth={Math.min(depth, LAST_SHOWN_DEPTH + 1)}
              inert={depth > 0}
              style={style}
              {...(depth === 0 ? drag : {})}
            >
              <span className="mb-quote" aria-hidden="true">
                “
              </span>
              <Text
                as="p"
                className="mb-deck-text"
                value={item.text}
                mark={{ field: 'text', item: item.id }}
              />
              <Text
                as="span"
                className="mb-deck-author"
                value={item.author}
                mark={{ field: 'author', item: item.id }}
              />
            </div>
          );
        })}
      </div>
    </Interactive>
  );
}
