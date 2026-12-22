import { APP_SECTION_TYPES, type HostedAppId, type PlansConfig } from '@marea/schema';

interface AppDefinition {
  id: HostedAppId;
  sectionType: 'pricing';
  defaultConfig: (sectionId: string) => PlansConfig;
}

export const APPS: Readonly<Record<HostedAppId, AppDefinition>> = {
  plans: {
    id: 'plans',
    sectionType: APP_SECTION_TYPES.plans,
    defaultConfig: (sectionId) => ({
      sectionId,
      billing: { cycle: 'mensal', annualDiscount: 0 },
      trial: { on: false },
      rules: { reminder: true, selfCancel: true, planChange: true },
    }),
  },
};
