import type { Locale } from '@marea/i18n';
import { billingCycles, planAmountMinor } from '@marea/schema/values';
import type { PlansConfig } from '@marea/schema';
import { useContext, useState } from 'react';
import { ActionLink, buttonTarget } from './action-link.tsx';
import { SubscribeDialog } from './parts.tsx';
import type { SubscribeOffer } from './subscribe-dialog.tsx';
import { SubscribeFrame } from './subscribe-frame.ts';
import type { BlockProps } from './types.ts';

type Section = BlockProps<'pricing'>['section'];

interface PlanActionProps {
  plan: Section['items'][number];
  section: Section;
  site: BlockProps<'pricing'>['site'];
  plans: PlansConfig | null;
  privacyUrl: string | undefined;
  lang: Locale;
}

function offerOf(
  plan: PlanActionProps['plan'],
  config: PlansConfig,
  privacyUrl: string | undefined,
): SubscribeOffer | undefined {
  const options = billingCycles(config.billing.cycle).flatMap((cycle) => {
    const amountMinor = planAmountMinor(plan, config.billing, cycle);
    return amountMinor === undefined ? [] : [{ cycle, amountMinor }];
  });
  if (options.length === 0) return undefined;
  return {
    planId: plan.id,
    planName: plan.name,
    options,
    trialDays: config.trial.on ? config.trial.days : 0,
    annualDiscount: config.billing.annualDiscount,
    privacyUrl,
  };
}

export function PlanAction({
  plan,
  section,
  site,
  plans,
  privacyUrl,
  lang,
}: Readonly<PlanActionProps>) {
  const frame = useContext(SubscribeFrame);
  const [opener, setOpener] = useState<HTMLElement | null>(null);
  const offer = frame !== undefined && plans ? offerOf(plan, plans, privacyUrl) : undefined;
  return (
    <>
      <ActionLink
        text={plan.button.text}
        target={buttonTarget(site, section, plan.button.targetSectionId)}
        look={site.theme.button}
        theme={site.theme}
        mark={{ field: 'button.text', item: plan.id }}
        onPress={
          offer
            ? (event) => {
                setOpener(event.currentTarget);
              }
            : undefined
        }
      />
      {frame && offer && opener ? (
        <SubscribeDialog
          offer={offer}
          frame={frame}
          lang={lang}
          opener={opener}
          onClose={() => {
            setOpener(null);
          }}
        />
      ) : null}
    </>
  );
}
