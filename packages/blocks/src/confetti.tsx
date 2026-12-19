import { useState } from 'react';
import { randomUnit, reducedMotion, useTimeout } from './interaction.ts';
import type { Variables } from './theme.ts';

const PIECES = 50;
const SHOWN_MS = 2200;
const COLORS = ['var(--mb-accent)', '#FFD25A', '#4CE0D2', '#FF6EC7', '#FFFFFF'];

type Piece = Variables & { key: number };

function pieces(): Piece[] {
  return Array.from({ length: PIECES }, (_, index) => ({
    key: index,
    top: `${(40 + randomUnit() * 120).toFixed(0)}px`,
    left: `${(randomUnit() * 100).toFixed(1)}%`,
    width: `${(6 + randomUnit() * 6).toFixed(1)}px`,
    height: `${(10 + randomUnit() * 8).toFixed(1)}px`,
    background: COLORS[index % COLORS.length],
    animationDuration: `${(900 + randomUnit() * 900).toFixed(0)}ms`,
  }));
}

export function useConfetti() {
  const [shown, setShown] = useState<Piece[]>([]);
  const timer = useTimeout();
  const burst = () => {
    if (reducedMotion()) return;
    clearTimeout(timer.current);
    setShown(pieces());
    timer.current = setTimeout(() => {
      setShown([]);
    }, SHOWN_MS);
  };
  const layer =
    shown.length === 0 ? null : (
      <span className="mb-confetti" aria-hidden="true">
        {shown.map(({ key, ...style }) => (
          <span key={key} style={style} />
        ))}
      </span>
    );
  return { burst, layer };
}
