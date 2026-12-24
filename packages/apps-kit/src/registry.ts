import {
  APP_SECTION_TYPES,
  type ContactFormConfig,
  type HostedAppId,
  type LocationConfig,
  type MailingListConfig,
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

const mailingList: AppDefinition<'mailing_list', MailingListConfig> = {
  id: 'mailing_list',
  sectionType: APP_SECTION_TYPES.mailing_list,
  defaultConfig: (sectionId) => ({ sectionId }),
};

export const APPS = {
  plans,
  location,
  contact_form: contactForm,
  mailing_list: mailingList,
} as const;
