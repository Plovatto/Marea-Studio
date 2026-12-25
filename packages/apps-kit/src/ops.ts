import {
  appSectionIds,
  bookingConfigSchema,
  contactFormConfigSchema,
  LIMITS,
  plansConfigSchema,
  type AppId,
  HOSTED_APP_IDS,
  type HostedAppId,
  isSiteWideApp,
  locationConfigSchema,
  type BookingConfig,
  type ContactFormConfig,
  type LocationConfig,
  type PlansConfig,
  type Site,
} from '@marea/schema';
import type { z } from 'zod';
import { APPS, type AppDefaults } from './registry.ts';
import { enableTranslation } from './translation-ops.ts';

type Section = Site['sections'][number];

export function enableApp(site: Site, app: AppId, section: Section, defaults?: AppDefaults): Site {
  if (app === 'translation') return enableTranslation(site);
  if (isSiteWideApp(app)) return site;
  const current = site.apps[app];
  if (current?.enabled) return site;
  if (current) return { ...site, apps: { ...site.apps, [app]: { ...current, enabled: true } } };
  const { sectionType, defaultConfig } = APPS[app];
  const hosts = site.sections.filter((candidate) => candidate.type === sectionType);
  const host = hosts.find((candidate) => !candidate.hidden) ?? hosts[0];
  if (host) {
    return {
      ...site,
      apps: { ...site.apps, [app]: { enabled: true, config: defaultConfig(host.id, defaults) } },
    };
  }
  if (section.type !== sectionType || site.sections.length >= LIMITS.sections) return site;
  return {
    ...site,
    sections: [...site.sections, section],
    apps: { ...site.apps, [app]: { enabled: true, config: defaultConfig(section.id, defaults) } },
  };
}

export function disableApp(site: Site, app: AppId): Site {
  const current = site.apps[app];
  if (!current?.enabled) return site;
  return { ...site, apps: { ...site.apps, [app]: { ...current, enabled: false } } };
}

export function releaseAppSection(site: Site, sectionId: string): Site {
  if (appSectionIds(site.apps).every((id) => id !== sectionId)) return site;
  const released: string[] = HOSTED_APP_IDS.filter(
    (app) => site.apps[app]?.config.sectionId === sectionId,
  );
  const apps = Object.fromEntries(
    Object.entries(site.apps).filter(([app]) => !released.includes(app)),
  );
  return { ...site, apps };
}

type HostedSettings<Config extends { sectionId: string }> = Omit<Config, 'sectionId'>;

function setHostedConfig<Config extends { sectionId: string }>(
  site: Site,
  app: HostedAppId,
  schema: z.ZodType<Config>,
  settings: HostedSettings<Config>,
): Site {
  const current = site.apps[app];
  if (!current?.enabled) return site;
  const next = schema.safeParse({ ...settings, sectionId: current.config.sectionId });
  if (!next.success || JSON.stringify(next.data) === JSON.stringify(current.config)) return site;
  return { ...site, apps: { ...site.apps, [app]: { ...current, config: next.data } } };
}

export type PlansSettings = HostedSettings<PlansConfig>;

export const setPlansConfig = (site: Site, settings: PlansSettings): Site =>
  setHostedConfig(site, 'plans', plansConfigSchema, settings);

export type LocationSettings = HostedSettings<LocationConfig>;

export const setLocationConfig = (site: Site, settings: LocationSettings): Site =>
  setHostedConfig(site, 'location', locationConfigSchema, settings);

export type ContactFormSettings = HostedSettings<ContactFormConfig>;

export const setContactFormConfig = (site: Site, settings: ContactFormSettings): Site =>
  setHostedConfig(site, 'contact_form', contactFormConfigSchema, settings);

export type BookingSettings = HostedSettings<Omit<BookingConfig, 'ownerSaved'>>;

export const setBookingConfig = (site: Site, settings: BookingSettings): Site =>
  setHostedConfig(site, 'booking', bookingConfigSchema, { ...settings, ownerSaved: true });
