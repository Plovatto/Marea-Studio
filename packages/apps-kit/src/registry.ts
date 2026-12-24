import {
  APP_SECTION_TYPES,
  type ContactFormConfig,
  type HostedAppId,
  type LocationConfig,
  type PlansConfig,
} from '@marea/schema';

interface AppDefinition<Id extends HostedAppId, Config> {
  id: Id;
  sectionType: (typeof APP_SECTION_TYPES)[Id];
  defaultConfig: (sectionId: string) => Config;
}

const plans: AppDefinition<'plans', PlansConfig> = {
  id: 'plans',
  sectionType: APP_SECTION_TYPES.plans,
  defaultConfig: (sectionId) => ({
    sectionId,
    billing: { cycle: 'mensal', annualDiscount: 0 },
    trial: { on: false },
    rules: { reminder: true, selfCancel: true, planChange: true },
  }),
};

const location: AppDefinition<'location', LocationConfig> = {
  id: 'location',
  sectionType: APP_SECTION_TYPES.location,
  defaultConfig: (sectionId) => ({ sectionId, address: '', hours: '', phone: '' }),
};

const contactForm: AppDefinition<'contact_form', ContactFormConfig> = {
  id: 'contact_form',
  sectionType: APP_SECTION_TYPES.contact_form,
  defaultConfig: (sectionId) => ({ sectionId, notify: true }),
};

export const APPS = { plans, location, contact_form: contactForm } as const;
