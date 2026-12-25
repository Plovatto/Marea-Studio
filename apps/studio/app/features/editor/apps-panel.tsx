import {
  APPS,
  type ContactFormSettings,
  type BookingSettings,
  type LocationSettings,
  type PlansSettings,
  type SiteWideConfigs,
} from '@marea/apps-kit';
import {
  apps as appsCatalog,
  contact as contactCatalog,
  cookieNotice as cookieNoticeCatalog,
  coupon as couponCatalog,
  createTranslator,
  location as locationCatalog,
  statistics as statisticsCatalog,
  newsletter as newsletterCatalog,
  booking as bookingCatalog,
  testimonials as testimonialsCatalog,
  translation as translationCatalog,
  whatsapp as whatsappCatalog,
  type Locale,
} from '@marea/i18n';
import {
  APP_IDS,
  LIMITS,
  planFitsApp,
  type AppId,
  type Language,
  type Site,
  type SiteWideAppId,
} from '@marea/schema';
import { Button, Switch } from '@marea/ui';
import { BookingPanel } from './booking-panel.tsx';
import { ContactFormPanel } from './contact-form-panel.tsx';
import { CookieNoticePanel } from './cookie-notice-panel.tsx';
import { CouponPanel } from './coupon-panel.tsx';
import { LocationPanel } from './location-panel.tsx';
import { MailingListPanel } from './mailing-list-panel.tsx';
import { TestimonialRequestsPanel } from './testimonials-panel.tsx';
import { PlansSettingsForm } from './plans-settings.tsx';
import { StatisticsPanel } from './statistics-panel.tsx';
import type { Translated } from './publish.ts';
import { TranslationPanel, type TranslationActions } from './translation-panel.tsx';
import { WhatsappPanel } from './whatsapp-panel.tsx';

const t = createTranslator(appsCatalog);
const tTranslation = createTranslator(translationCatalog);
const tWhatsapp = createTranslator(whatsappCatalog);
const tLocation = createTranslator(locationCatalog);
const tContact = createTranslator(contactCatalog);
const tNewsletter = createTranslator(newsletterCatalog);
const tBooking = createTranslator(bookingCatalog);
const tTestimonials = createTranslator(testimonialsCatalog);
const tCookieNotice = createTranslator(cookieNoticeCatalog);
const tCoupon = createTranslator(couponCatalog);
const tStatistics = createTranslator(statisticsCatalog);

export type TranslationTools = Omit<TranslationActions, 'onEnable' | 'onDisable'>;

export interface TranslationState {
  statuses: Translated['languages'] | undefined;
  publishing: boolean;
  previewing: Language | null;
  tools: TranslationTools;
}

const STEPS = ['1', '2', '3'] as const;

interface AppsPanelProps {
  open: AppId | null;
  onOpenChange: (app: AppId | null) => void;
  locale: Locale;
  site: Site;
  siteId: string;
  published: boolean;
  onEnable: (app: AppId) => void;
  onDisable: (app: AppId) => void;
  onPlansChange: (settings: PlansSettings) => void;
  onLocationChange: (settings: LocationSettings, editing?: string) => void;
  onContactFormChange: (settings: ContactFormSettings) => void;
  onBookingChange: (settings: BookingSettings, editing?: string) => void;
  onSiteWideChange: <App extends SiteWideAppId>(
    app: App,
    config: SiteWideConfigs[App],
    editing?: string,
  ) => void;
  onEditDone: () => void;
  translation: TranslationState;
}

interface DetailProps extends AppsPanelProps {
  app: 'plans';
  onBack: () => void;
}

function AppDetail({
  locale,
  site,
  siteId,
  app,
  onEnable,
  onDisable,
  onPlansChange,
  onBack,
}: Readonly<DetailProps>) {
  const entry = site.apps[app];
  const host = site.sections.find((section) => section.id === entry?.config.sectionId);
  const hasHost = site.sections.some((section) => section.type === APPS[app].sectionType);
  const blocked = !entry && !hasHost && site.sections.length >= LIMITS.sections;

  return (
    <div className="grid gap-3 text-sm">
      <Button variant="secondary" onClick={onBack}>
        {t(locale, 'back')}
      </Button>
      <h3 className="text-base font-semibold">{t(locale, `${app}Name`)}</h3>
      <p className="text-muted">{t(locale, `${app}Summary`)}</p>
      {blocked ? (
        <p role="alert" className="rounded-lg border-2 border-ink p-3">
          {t(locale, 'full')}
        </p>
      ) : (
        <Switch
          label={t(locale, 'enable')}
          checked={entry?.enabled === true}
          onChange={(checked) => {
            if (checked) onEnable(app);
            else onDisable(app);
          }}
        />
      )}
      {host ? <p className="text-muted">{t(locale, 'host', { name: host.name })}</p> : null}
      {entry?.enabled && host?.type === 'pricing' && !host.items.every(planFitsApp) ? (
        <p role="alert" className="rounded-lg border-2 border-ink p-3">
          {t(locale, 'plansNeedsPrice')}
        </p>
      ) : null}
      <ol aria-label={t(locale, 'stepsLabel')} className="grid list-decimal gap-2 pl-5">
        {STEPS.map((step) => (
          <li key={step}>{t(locale, `${app}Step${step}`)}</li>
        ))}
      </ol>
      {entry?.enabled ? (
        <PlansSettingsForm locale={locale} config={entry.config} onChange={onPlansChange} />
      ) : null}
      {entry?.enabled ? (
        <a href={`/editar/${siteId}/asaas`} className="underline">
          {t(locale, 'asaasOpen')}
        </a>
      ) : null}
    </div>
  );
}

type CardTexts = (locale: Locale, key: 'name' | 'summary') => string;

const CARD_TEXTS: Record<Exclude<AppId, 'plans'>, CardTexts> = {
  translation: tTranslation,
  whatsapp: tWhatsapp,
  location: tLocation,
  contact_form: tContact,
  mailing_list: tNewsletter,
  testimonial_requests: tTestimonials,
  booking: tBooking,
  cookie_notice: tCookieNotice,
  coupon: tCoupon,
  statistics: tStatistics,
};

function cardOf(locale: Locale, app: AppId) {
  if (app === 'plans') return { name: t(locale, 'plansName'), summary: t(locale, 'plansSummary') };
  const texts = CARD_TEXTS[app];
  return { name: texts(locale, 'name'), summary: texts(locale, 'summary') };
}

export function AppsPanel(props: Readonly<AppsPanelProps>) {
  const { locale, site, translation, open, onOpenChange: setOpen } = props;

  if (open === 'translation') {
    return (
      <TranslationPanel
        locale={locale}
        site={site}
        statuses={translation.statuses}
        publishing={translation.publishing}
        previewing={translation.previewing}
        actions={{
          ...translation.tools,
          onEnable: () => {
            props.onEnable('translation');
          },
          onDisable: () => {
            props.onDisable('translation');
          },
        }}
        onBack={() => {
          setOpen(null);
        }}
      />
    );
  }
  if (open === 'whatsapp') {
    return (
      <WhatsappPanel
        locale={locale}
        entry={site.apps.whatsapp}
        actions={{
          onEnable: () => {
            props.onEnable('whatsapp');
          },
          onDisable: () => {
            props.onDisable('whatsapp');
          },
          onConfig: (config, editing) => {
            props.onSiteWideChange('whatsapp', config, editing);
          },
          onDone: props.onEditDone,
        }}
        onBack={() => {
          setOpen(null);
        }}
      />
    );
  }
  if (open === 'cookie_notice') {
    return (
      <CookieNoticePanel
        locale={locale}
        entry={site.apps.cookie_notice}
        actions={{
          onEnable: () => {
            props.onEnable('cookie_notice');
          },
          onDisable: () => {
            props.onDisable('cookie_notice');
          },
          onConfig: (config, editing) => {
            props.onSiteWideChange('cookie_notice', config, editing);
          },
          onDone: props.onEditDone,
        }}
        onBack={() => {
          setOpen(null);
        }}
      />
    );
  }
  if (open === 'coupon') {
    return (
      <CouponPanel
        locale={locale}
        entry={site.apps.coupon}
        actions={{
          onEnable: () => {
            props.onEnable('coupon');
          },
          onDisable: () => {
            props.onDisable('coupon');
          },
          onConfig: (config, editing) => {
            props.onSiteWideChange('coupon', config, editing);
          },
          onDone: props.onEditDone,
        }}
        onBack={() => {
          setOpen(null);
        }}
      />
    );
  }
  if (open === 'statistics') {
    return (
      <StatisticsPanel
        locale={locale}
        siteId={props.siteId}
        published={props.published}
        entry={site.apps.statistics}
        actions={{
          onEnable: () => {
            props.onEnable('statistics');
          },
          onDisable: () => {
            props.onDisable('statistics');
          },
        }}
        onBack={() => {
          setOpen(null);
        }}
      />
    );
  }
  if (open === 'location') {
    return (
      <LocationPanel
        locale={locale}
        site={site}
        actions={{
          onEnable: () => {
            props.onEnable('location');
          },
          onDisable: () => {
            props.onDisable('location');
          },
          onConfig: props.onLocationChange,
          onDone: props.onEditDone,
        }}
        onBack={() => {
          setOpen(null);
        }}
      />
    );
  }
  if (open === 'contact_form') {
    return (
      <ContactFormPanel
        locale={locale}
        site={site}
        actions={{
          onEnable: () => {
            props.onEnable('contact_form');
          },
          onDisable: () => {
            props.onDisable('contact_form');
          },
          onConfig: props.onContactFormChange,
        }}
        onBack={() => {
          setOpen(null);
        }}
      />
    );
  }
  if (open === 'mailing_list') {
    return (
      <MailingListPanel
        locale={locale}
        site={site}
        actions={{
          onEnable: () => {
            props.onEnable('mailing_list');
          },
          onDisable: () => {
            props.onDisable('mailing_list');
          },
        }}
        onBack={() => {
          setOpen(null);
        }}
      />
    );
  }
  if (open === 'testimonial_requests') {
    return (
      <TestimonialRequestsPanel
        locale={locale}
        site={site}
        actions={{
          onEnable: () => {
            props.onEnable('testimonial_requests');
          },
          onDisable: () => {
            props.onDisable('testimonial_requests');
          },
        }}
        onBack={() => {
          setOpen(null);
        }}
      />
    );
  }
  if (open === 'booking') {
    return (
      <BookingPanel
        locale={locale}
        site={site}
        actions={{
          onEnable: () => {
            props.onEnable('booking');
          },
          onDisable: () => {
            props.onDisable('booking');
          },
          onConfig: props.onBookingChange,
          onDone: props.onEditDone,
        }}
        onBack={() => {
          setOpen(null);
        }}
      />
    );
  }
  if (open) {
    return (
      <AppDetail
        {...props}
        app={open}
        onBack={() => {
          setOpen(null);
        }}
      />
    );
  }
  return (
    <ul className="grid gap-2 text-sm">
      {APP_IDS.map((app) => (
        <li key={app} className="grid gap-2 rounded-lg border-2 border-ink p-3">
          <span className="font-semibold">{cardOf(locale, app).name}</span>
          <span className="text-muted">{cardOf(locale, app).summary}</span>
          <span className="flex items-center justify-between gap-2">
            <span>{t(locale, site.apps[app]?.enabled ? 'on' : 'off')}</span>
            <Button
              aria-label={`${t(locale, 'open')}: ${cardOf(locale, app).name}`}
              onClick={() => {
                setOpen(app);
              }}
            >
              {t(locale, 'open')}
            </Button>
          </span>
        </li>
      ))}
    </ul>
  );
}
