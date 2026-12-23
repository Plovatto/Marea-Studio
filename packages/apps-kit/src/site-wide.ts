import {
  whatsappConfigSchema,
  type SiteWideAppId,
  type Site,
  type WhatsappConfig,
} from '@marea/schema';

export type SiteWideConfig = WhatsappConfig;

export interface SiteWideTexts {
  label: string;
  message: string;
}

const SCHEMAS = { whatsapp: whatsappConfigSchema } as const;

const DEFAULTS = {
  whatsapp: ({ label, message }: SiteWideTexts): WhatsappConfig => ({
    phone: '',
    label,
    message,
    position: 'right',
  }),
} as const satisfies Record<SiteWideAppId, (texts: SiteWideTexts) => SiteWideConfig>;

export function enableSiteWide(site: Site, app: SiteWideAppId, texts: SiteWideTexts): Site {
  const current = site.apps[app];
  if (current?.enabled) return site;
  if (current) return { ...site, apps: { ...site.apps, [app]: { ...current, enabled: true } } };
  const config = SCHEMAS[app].safeParse(DEFAULTS[app](texts));
  if (!config.success) return site;
  return { ...site, apps: { ...site.apps, [app]: { enabled: true, config: config.data } } };
}

export function setSiteWideConfig(site: Site, app: SiteWideAppId, settings: SiteWideConfig): Site {
  const current = site.apps[app];
  if (!current?.enabled) return site;
  const next = SCHEMAS[app].safeParse(settings);
  if (!next.success || JSON.stringify(next.data) === JSON.stringify(current.config)) return site;
  return { ...site, apps: { ...site.apps, [app]: { ...current, config: next.data } } };
}
