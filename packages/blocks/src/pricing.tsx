import type { Locale } from '@marea/i18n';
import { ActionLink, buttonTarget } from './action-link.tsx';
import { gridColumns, ItemList } from './item-list.tsx';
import { mostPopular, priceLabel } from './money.ts';
import { Text } from './text.tsx';
import type { BlockProps } from './types.ts';

export function Pricing({
  section,
  site,
  lang,
}: Readonly<BlockProps<'pricing'> & { lang: Locale }>) {
  const { items, variant, hide } = section;
  const { theme } = site;
  return (
    <ItemList
      section={section}
      as="ul"
      columns={variant === 'lista' ? 1 : gridColumns(items.length)}
    >
      {items.map((plan) => {
        const { amount, per } = priceLabel(plan, lang);
        return (
          <li
            key={plan.id}
            className="mb-card"
            data-style={theme.card}
            data-highlighted={plan.highlighted || undefined}
          >
            {plan.highlighted ? <span className="mb-badge">{mostPopular(lang)}</span> : null}
            <Text
              as="h3"
              className="mb-item-title"
              value={plan.name}
              mark={{ field: 'name', item: plan.id }}
            />
            <div>
              <span className="mb-price">{amount}</span>
              <Text as="span" className="mb-per" value={per} />
            </div>
            <ul className="mb-features">
              {plan.features.map((feature, index) => (
                <li key={`${String(index)}-${feature}`}>
                  <span className="mb-check" aria-hidden="true">
                    ✓
                  </span>
                  <Text
                    as="span"
                    value={feature}
                    mark={{ field: 'features', item: plan.id, line: index }}
                  />
                </li>
              ))}
            </ul>
            {hide.botoes ? null : (
              <ActionLink
                text={plan.button.text}
                target={buttonTarget(site, section, plan.button.targetSectionId)}
                look={theme.button}
                theme={theme}
                mark={{ field: 'button.text', item: plan.id }}
              />
            )}
          </li>
        );
      })}
    </ItemList>
  );
}
