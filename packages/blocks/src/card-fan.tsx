import type { Locale } from '@marea/i18n';
import { CardBody, Interactive } from './interactive.tsx';
import { translate } from './labels.ts';
import { useBlockTabStop } from './marks.tsx';
import type { Variables } from './theme.ts';
import type { BlockProps } from './types.ts';

export const FAN_SIZES = {
  wide: { width: 220, height: 280, step: 150 },
  narrow: { width: 170, height: 220, step: 46 },
} as const;

export const FAN_EDGE = 8;

const OPEN_TURN_DEG = 9;
const ORIGIN_DEPTH = 1.2;

export const fanOffset = (index: number, count: number) => index - (count - 1) / 2;

export const fanHalf = (count: number) => Math.max((count - 1) / 2, 0.5);

export function fanReach(count: number, size: Readonly<{ width: number; height: number }>) {
  const turn = (((count - 1) / 2) * OPEN_TURN_DEG * Math.PI) / 180;
  return (size.width / 2) * Math.cos(turn) + ORIGIN_DEPTH * size.height * Math.sin(turn);
}

const px = (value: number) => `${value.toFixed(1)}px`;

export function CardFan({
  section,
  site,
  lang,
}: Readonly<BlockProps<'card_fan'> & { lang: Locale }>) {
  const { items } = section;
  const count = items.length;
  const tabStop = useBlockTabStop();
  const room: Variables = {
    '--mb-half': fanHalf(count),
    '--mb-reach': px(fanReach(count, FAN_SIZES.wide)),
    '--mb-reach-narrow': px(fanReach(count, FAN_SIZES.narrow)),
  };
  return (
    <Interactive section={section} hint={translate(lang, 'fan.hint')}>
      <div
        className="mb-items mb-fan"
        role="group"
        tabIndex={tabStop}
        aria-label={translate(lang, 'fan.label')}
        style={room}
      >
        {items.map((item, index) => {
          const offset: Variables = { '--mb-off': fanOffset(index, count) };
          return (
            <div key={item.id} className="mb-card" data-style={site.theme.card} style={offset}>
              <CardBody item={item} index={index} />
            </div>
          );
        })}
      </div>
    </Interactive>
  );
}
