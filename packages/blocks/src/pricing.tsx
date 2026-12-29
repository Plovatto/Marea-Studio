import { formatDuration, type Locale } from '@marea/i18n';
import { gridColumns, ItemList } from './item-list.tsx';
import { privacyLinkOf, yearlyAmountMinor } from '@marea/schema/values';
import { translate } from './labels.ts';
import { formatMinor, mostPopular, priceLabel } from './money.ts';
import { moved, offsetAt } from './offsets.ts';
import { PlanAction } from './plan-action.tsx';
import { Text } from './text.tsx';
import type { BlockProps } from './types.ts';

export function Pricing({
  section,
  site,
  lang,
}: Readonly<BlockProps<'pricing'> & { lang: Locale }>) {
  const { items, variant, hide } = section;
  const { theme } = site;
  const plans = site.apps?.plans;
  const billing = plans?.enabled && plans.config.sectionId === section.id ? plans.config : null;
  const notice = site.apps?.cookie_notice;
  const privacyUrl = notice?.enabled ? privacyLinkOf(notice.config) : undefined;
  return (
    <ItemList
      section={section}
      as="ul"
      columns={variant === 'lista' ? 1 : gridColumns(items.length)}
    >
      {items.map((plan) => {
        const { amount, per } = priceLabel(plan, lang);
        const yearly =
          billing && plan.price.type === 'amount' && billing.billing.cycle !== 'mensal'
            ? {
                label: formatMinor(
                  yearlyAmountMinor(plan.price.amount_minor, billing.billing.annualDiscount),
                  plan.price.currency,
                  lang,
                ),
                discount: billing.billing.annualDiscount,
              }
            : null;
        const yearOnly = yearly && billing?.billing.cycle === 'anual';
        return (
          <li
            key={plan.id}
            className="mb-card"
            data-style={theme.card}
            data-highlighted={plan.highlighted || undefined}
            {...moved(offsetAt(section.offsets, plan.id))}
          >
            {plan.highlighted ? <span className="mb-badge">{mostPopular(lang)}</span> : null}
            <Text
              as="h3"
              className="mb-item-title"
              value={plan.name}
              mark={{ field: 'name', item: plan.id }}
            />
            <div>
              <span className="mb-price">{yearOnly ? yearly.label : amount}</span>
              <Text
                as="span"
                className="mb-per"
                value={yearOnly ? translate(lang, 'pricing.perYear') : per}
              />
            </div>
            {yearly && !yearOnly ? (
              <p className="mb-per">
                {translate(lang, 'pricing.yearlyOr', { amount: yearly.label })}
                {yearly.discount > 0
                  ? ` · ${translate(lang, 'pricing.yearlySave', { percent: yearly.discount })}`
                  : ''}
              </p>
            ) : null}
            {billing?.trial.on ? (
              <p className="mb-per">
                {translate(lang, 'pricing.trial', {
                  duration: formatDuration(lang, 'day', billing.trial.days),
                })}
              </p>
            ) : null}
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
              <PlanAction
                plan={plan}
                section={section}
                site={site}
                plans={billing}
                privacyUrl={privacyUrl}
                lang={lang}
              />
            )}
          </li>
        );
      })}
    </ItemList>
  );
}
