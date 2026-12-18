import type { Locale } from '@marea/i18n';
import { CardBody, Interactive } from './interactive.tsx';
import { translate } from './labels.ts';
import type { Variables } from './theme.ts';
import type { BlockProps } from './types.ts';

export const fanOffset = (index: number, count: number) => index - (count - 1) / 2;

export function CardFan({
  section,
  site,
  lang,
}: Readonly<BlockProps<'card_fan'> & { lang: Locale }>) {
  const { items } = section;
  const gaps: Variables = { '--mb-gaps': Math.max(items.length - 1, 1) };
  return (
    <Interactive section={section} hint={translate(lang, 'fan.hint')}>
      <ul
        className="mb-items mb-fan"
        tabIndex={0}
        aria-label={translate(lang, 'fan.label')}
        style={gaps}
      >
        {items.map((item, index) => {
          const offset: Variables = { '--mb-off': fanOffset(index, items.length) };
          return (
            <li key={item.id} className="mb-card" data-style={site.theme.card} style={offset}>
              <CardBody item={item} index={index} />
            </li>
          );
        })}
      </ul>
    </Interactive>
  );
}
