import type { Locale } from '@marea/i18n';
import { useMemo, useState } from 'react';
import { wheelPaint } from './colors.ts';
import { useConfetti } from './confetti.tsx';
import { randomUnit, randomWord, reducedMotion, useTimeout } from './interaction.ts';
import { Interactive } from './interactive.tsx';
import { translate } from './labels.ts';
import { useBlockTabStop } from './marks.tsx';
import { Text } from './text.tsx';
import type { Variables } from './theme.ts';
import type { BlockProps } from './types.ts';
import { usePalette } from './use-palette.ts';

const FULL_TURN = 360;
const SPIN_TURNS = 5 * FULL_TURN;
const SPIN_MS = 4300;
const JITTER = 0.35;
const ANNOUNCE_MS = 100;
const WIDE_CHAR = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
const CAPITAL = /\p{Lu}/u;

const charEms = (char: string) => {
  if (WIDE_CHAR.test(char)) return 1;
  return CAPITAL.test(char) ? 0.74 : 0.62;
};

export const textEms = (text: string) =>
  Array.from(text).reduce((sum, char) => sum + charEms(char), 0);

export function fairIndex(count: number, random: (word: Uint32Array<ArrayBuffer>) => void) {
  const limit = Math.floor(2 ** 32 / count) * count;
  const word = new Uint32Array(1);
  do {
    random(word);
  } while ((word[0] ?? 0) >= limit);
  return (word[0] ?? 0) % count;
}

const turnMod = (angle: number) => ((angle % FULL_TURN) + FULL_TURN) % FULL_TURN;

export function landing(previous: number, index: number, count: number, jitter: number) {
  const segment = FULL_TURN / count;
  const under = index * segment + segment / 2 + jitter * segment * JITTER;
  return previous + SPIN_TURNS + turnMod(FULL_TURN - under - previous);
}

export const pointedIndex = (turn: number, count: number) =>
  Math.floor(turnMod(FULL_TURN - turnMod(turn)) / (FULL_TURN / count)) % count;

interface Spin {
  turn: number;
  won: number | null;
  spinning: boolean;
}

export function PrizeWheel({
  section,
  site,
  lang,
}: Readonly<BlockProps<'prize_wheel'> & { lang: Locale }>) {
  const { items } = section;
  const { theme } = site;
  const count = items.length;
  const [spin, setSpin] = useState<Spin>({ turn: 0, won: null, spinning: false });
  const timer = useTimeout();
  const tabStop = useBlockTabStop();
  const { burst, layer } = useConfetti();
  const palette = usePalette(section, theme);
  const paint = useMemo(() => wheelPaint(palette, theme.accent), [palette, theme.accent]);
  const segment = FULL_TURN / count;
  const tone = (index: number) => paint[index % paint.length] ?? { fill: '', ink: '' };
  const disc = items
    .map((_, index) => {
      const from = (index * segment).toFixed(3);
      const to = ((index + 1) * segment).toFixed(3);
      return `${tone(index).fill} ${from}deg ${to}deg`;
    })
    .join(',');
  const won = spin.won === null ? undefined : items[spin.won];
  const message = won ? translate(lang, 'wheel.won', { prize: won.prize }) : '';

  const onSpin = () => {
    if (spin.spinning) return;
    const index = fairIndex(count, randomWord);
    const turn = landing(spin.turn, index, count, randomUnit() * 2 - 1);
    const still = reducedMotion();
    clearTimeout(timer.current);
    setSpin({ turn, won: null, spinning: !still });
    timer.current = setTimeout(
      () => {
        setSpin({ turn, won: index, spinning: false });
        burst();
      },
      still ? ANNOUNCE_MS : SPIN_MS,
    );
  };

  return (
    <Interactive section={section} said={message}>
      <div className="mb-items mb-wheel">
        <div className="mb-wheel-box">
          <span className="mb-wheel-pointer" aria-hidden="true" />
          <ul
            className="mb-wheel-disc"
            aria-label={translate(lang, 'wheel.prizes')}
            style={{
              background: `conic-gradient(${disc})`,
              transform: `rotate(${String(spin.turn)}deg)`,
            }}
          >
            {items.map((item, index) => {
              const style: Variables = {
                '--mb-turn': `${String(segment * index + segment / 2 - FULL_TURN / 4)}deg`,
                '--mb-ems': textEms(item.prize).toFixed(2),
                color: tone(index).ink,
              };
              return (
                <li key={item.id} className="mb-wheel-label" style={style}>
                  <Text as="span" value={item.prize} mark={{ field: 'prize', item: item.id }} />
                </li>
              );
            })}
          </ul>
          <span className="mb-wheel-hub" aria-hidden="true" />
        </div>
        <button
          type="button"
          className="mb-button"
          data-style={theme.button}
          data-size={theme.buttonSize}
          data-upper={theme.buttonUpper}
          data-control=""
          aria-disabled={spin.spinning || undefined}
          tabIndex={tabStop === undefined ? -1 : undefined}
          onClick={onSpin}
        >
          {translate(lang, spin.spinning ? 'wheel.spinning' : 'wheel.spin')}
        </button>
        {won ? (
          <p className="mb-wheel-won" aria-hidden="true">
            {message}
          </p>
        ) : null}
        {layer}
      </div>
    </Interactive>
  );
}
