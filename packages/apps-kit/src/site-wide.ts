import {
  cookieNoticeConfigSchema,
  couponConfigSchema,
  statisticsConfigSchema,
  whatsappConfigSchema,
  type CookieNoticeConfig,
  type CouponConfig,
  type Site,
  type SiteWideAppId,
  type StatisticsConfig,
  type WhatsappConfig,
} from '@marea/schema';

export interface SiteWideConfigs {
  whatsapp: WhatsappConfig;
  cookie_notice: CookieNoticeConfig;
  coupon: CouponConfig;
  statistics: StatisticsConfig;
}

export type SiteWideConfig = SiteWideConfigs[SiteWideAppId];

export interface SiteWideTexts {
  label: string;
  message: string;
}

const SCHEMAS = {
  whatsapp: whatsappConfigSchema,
  cookie_notice: cookieNoticeConfigSchema,
  coupon: couponConfigSchema,
  statistics: statisticsConfigSchema,
} as const;

const DEFAULTS: {
  [App in SiteWideAppId]: (texts: SiteWideTexts) => SiteWideConfigs[App];
} = {
  whatsapp: ({ label, message }) => ({ phone: '', label, message, position: 'right' }),
  cookie_notice: () => ({ position: 'bar', privacyUrl: '' }),
  coupon: () => ({ percent: 10, code: '', trigger: 'delay' }),
  statistics: () => ({}),
};

export function enableSiteWide(site: Site, app: SiteWideAppId, texts: SiteWideTexts): Site {
  const current = site.apps[app];
  if (current?.enabled) return site;
  if (current) return { ...site, apps: { ...site.apps, [app]: { ...current, enabled: true } } };
  const config = SCHEMAS[app].safeParse(DEFAULTS[app](texts));
  if (!config.success) return site;
  return { ...site, apps: { ...site.apps, [app]: { enabled: true, config: config.data } } };
}

export function setSiteWideConfig<App extends SiteWideAppId>(
  site: Site,
  app: App,
  settings: SiteWideConfigs[App],
): Site {
  const current = site.apps[app];
  if (!current?.enabled) return site;
  const next = SCHEMAS[app].safeParse(settings);
  if (!next.success || JSON.stringify(next.data) === JSON.stringify(current.config)) return site;
  return { ...site, apps: { ...site.apps, [app]: { ...current, config: next.data } } };
}
