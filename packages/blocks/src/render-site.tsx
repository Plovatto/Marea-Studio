import {
  couponConfigSchema,
  isPublishedSection,
  whatsappLink,
  type Site,
  type SwitcherView,
} from '@marea/schema';
import { memo, useMemo } from 'react';
import { BeforeAfter } from './before-after.tsx';
import { Benefits } from './benefits.tsx';
import { BookingBlock } from './booking-block.tsx';
import { CardDeck } from './card-deck.tsx';
import { CardFan } from './card-fan.tsx';
import { Carousel } from './carousel.tsx';
import { pagePalette } from './colors.ts';
import { ContactBlock } from './contact-form.tsx';
import { NewsletterBlock } from './newsletter-form.tsx';
import { Countdown } from './countdown.tsx';
import { customInks, customLooks } from './custom-style.ts';
import { CookieNotice } from './cookie-notice.tsx';
import { CouponPopup, couponVersion } from './coupon-popup.tsx';
import { armCoupon } from './coupon-trigger.ts';
import { Cta } from './cta.tsx';
import { SeamDecorations } from './decoration-layer.tsx';
import { Faq } from './faq.tsx';
import { GravityTags } from './gravity-tags.tsx';
import { Hero } from './hero.tsx';
import { LanguageSwitcher } from './language-switcher.tsx';
import { MapBlock } from './map-block.tsx';
import { OverlayHost, type OverlayEntry } from './overlay-host.tsx';
import { WhatsappButton } from './whatsapp-button.tsx';
import { MarksContext, type FreeView, type PickedFree, type PickedMark } from './marks.tsx';
import { Pricing } from './pricing.tsx';
import { PrizeWheel } from './prize-wheel.tsx';
import { announcementOn, firstOn } from './nav-palette.ts';
import { ScratchCard } from './scratch-card.tsx';
import { SectionFrame } from './section-frame.tsx';
import { LooksContext } from './section-looks.ts';
import { compileSiteStyles } from './style-css.ts';
import { SiteNav } from './site-nav.tsx';
import { Steps } from './steps.tsx';
import { Testimonials } from './testimonials.tsx';
import { themeVariables, type Variables } from './theme.ts';
import type { BlockSite, Section } from './types.ts';

export interface EditorView {
  selectedId: string | null;
  picked: PickedMark | null;
  hintId?: string;
  free?: FreeView;
  freePicked?: PickedFree | null;
}

export class UnknownSectionError extends Error {
  override name = 'UnknownSectionError';

  constructor(type: string) {
    super(`unknown section type: ${type}`);
  }
}

function content(section: Section, site: BlockSite, lang: Site['i18n']['main']) {
  switch (section.type) {
    case 'hero':
      return <Hero section={section} site={site} />;
    case 'cta':
      return <Cta section={section} site={site} />;
    case 'benefits':
    case 'tilt_cards':
      return <Benefits section={section} site={site} />;
    case 'how_it_works':
      return <Steps section={section} site={site} />;
    case 'pricing':
      return <Pricing section={section} site={site} lang={lang} />;
    case 'faq':
      return <Faq section={section} site={site} />;
    case 'testimonials':
      return <Testimonials section={section} site={site} lang={lang} />;
    case 'map':
      return <MapBlock section={section} site={site} lang={lang} />;
    case 'contact':
      return <ContactBlock section={section} site={site} lang={lang} />;
    case 'newsletter':
      return <NewsletterBlock section={section} site={site} lang={lang} />;
    case 'booking':
      return <BookingBlock section={section} site={site} lang={lang} />;
    case 'card_stack':
      return <CardDeck section={section} site={site} lang={lang} />;
    case 'card_fan':
      return <CardFan section={section} site={site} lang={lang} />;
    case 'carousel':
      return <Carousel section={section} site={site} lang={lang} />;
    case 'scratch_card':
      return <ScratchCard section={section} site={site} lang={lang} />;
    case 'prize_wheel':
      return <PrizeWheel section={section} site={site} lang={lang} />;
    case 'gravity_tags':
      return <GravityTags section={section} site={site} lang={lang} />;
    case 'before_after':
      return <BeforeAfter section={section} site={site} lang={lang} />;
    case 'countdown':
      return <Countdown section={section} site={site} lang={lang} />;
    default:
      throw new UnknownSectionError((section as { type: string }).type);
  }
}

function alignment(section: Section) {
  if (section.type !== 'hero') return section.align;
  return section.variant === 'centro' ? 'center' : 'left';
}

interface SectionViewProps {
  section: Section;
  next: Section | undefined;
  site: BlockSite;
  links: string;
  lang: Site['i18n']['main'];
  lead: { pc: boolean; cel: boolean };
  editor: boolean;
  selected: boolean;
  picked: PickedMark | null;
  hintId: string | undefined;
  free: FreeView | undefined;
  freePicked: PickedFree | null;
  styleCss: string;
}

const backdropOf = (section: Section | undefined) =>
  section ? JSON.stringify([section.background, section.style]) : '';

const sameNext = (before: Section | undefined, after: Section | undefined) =>
  before === after || backdropOf(before) === backdropOf(after);

const unchanged = (before: SectionViewProps, after: SectionViewProps) =>
  before.section === after.section &&
  sameNext(before.next, after.next) &&
  before.site.theme === after.site.theme &&
  before.site.apps?.plans === after.site.apps?.plans &&
  before.site.apps?.location === after.site.apps?.location &&
  before.site.apps?.contact_form === after.site.apps?.contact_form &&
  before.site.apps?.mailing_list === after.site.apps?.mailing_list &&
  before.site.apps?.testimonial_requests === after.site.apps?.testimonial_requests &&
  before.site.apps?.booking === after.site.apps?.booking &&
  before.links === after.links &&
  before.lang === after.lang &&
  before.lead.pc === after.lead.pc &&
  before.lead.cel === after.lead.cel &&
  before.editor === after.editor &&
  before.selected === after.selected &&
  before.picked === after.picked &&
  before.hintId === after.hintId &&
  before.free === after.free &&
  before.freePicked === after.freePicked &&
  before.styleCss === after.styleCss;

const SectionView = memo(function SectionView({
  section,
  next,
  site,
  lang,
  lead,
  editor,
  selected,
  picked,
  hintId,
  free,
  freePicked,
  styleCss,
}: Readonly<SectionViewProps>) {
  const marks = useMemo(
    () => (editor ? { tabbable: selected, picked, hintId, free, freePicked } : null),
    [editor, selected, picked, hintId, free, freePicked],
  );
  const frame = (
    <SectionFrame
      section={section}
      next={next}
      site={site}
      align={alignment(section)}
      lead={lead}
      selected={selected}
      styleCss={styleCss}
    >
      {content(section, site, lang)}
    </SectionFrame>
  );
  return (
    <>
      {marks ? <MarksContext value={marks}>{frame}</MarksContext> : frame}
      {next ? <SeamDecorations section={section} theme={site.theme} /> : null}
    </>
  );
}, unchanged);

const linkKey = (section: Section) =>
  `${section.id}:${section.type}:${section.hidden ? 'h' : 'v'}:${section.showOn}`;

interface NavViewProps {
  site: Site;
  lang: Site['i18n']['main'];
  links: string;
  backdrops: string;
}

const sameNav = (before: NavViewProps, after: NavViewProps) =>
  before.site.nav === after.site.nav &&
  before.site.theme === after.site.theme &&
  before.links === after.links &&
  before.backdrops === after.backdrops &&
  before.lang === after.lang;

const NavView = memo(function NavView({ site, lang }: Readonly<NavViewProps>) {
  return <SiteNav site={site} lang={lang} />;
}, sameNav);

const pageStyles = new WeakMap<Site['theme'], Variables>();

function pageStyle(theme: Site['theme']): Variables {
  const known = pageStyles.get(theme);
  if (known) return known;
  const page = pagePalette(theme.pageBg, theme.accent);
  const style = { ...themeVariables(theme), background: page.background, color: page.fg };
  pageStyles.set(theme, style);
  return style;
}

function couponOffer(site: Site) {
  const coupon = site.apps.coupon;
  if (coupon?.enabled !== true) return null;
  const parsed = couponConfigSchema.safeParse(coupon.config);
  return parsed.success && parsed.data.code !== '' ? parsed.data : null;
}

function floating(site: Site, lang: Site['i18n']['main'], preview: boolean) {
  const wa = site.apps.whatsapp;
  const whatsapp = wa?.enabled === true && whatsappLink(wa.config) !== undefined ? wa.config : null;
  const notice = site.apps.cookie_notice?.enabled === true ? site.apps.cookie_notice.config : null;
  const offer = couponOffer(site);
  const entries: OverlayEntry[] = [];
  if (notice) {
    entries.push({
      id: 'cookie_notice',
      dialog: false,
      render: (close) => (
        <CookieNotice config={notice} lang={lang} preview={preview} onAccept={close} />
      ),
    });
  }
  if (offer) {
    entries.push({
      id: 'coupon',
      dialog: true,
      oncePerVisitor: true,
      version: couponVersion(offer),
      arm: (show) => armCoupon(offer.trigger, show),
      render: (close) => (
        <CouponPopup config={offer} lang={lang} preview={preview} onClose={close} />
      ),
    });
  }
  if (!whatsapp && entries.length === 0) return null;
  return (
    <div className="mb-dock">
      {whatsapp ? <WhatsappButton config={whatsapp} lang={lang} /> : null}
      {entries.length > 0 ? <OverlayHost entries={entries} preview={preview} /> : null}
    </div>
  );
}

function asPublished(site: Site): Site {
  const unpublished = site.sections.filter(
    (section) => !section.hidden && !isPublishedSection(site, section),
  );
  if (unpublished.length === 0) return site;
  return {
    ...site,
    sections: site.sections.map((section) =>
      unpublished.includes(section) ? { ...section, hidden: true } : section,
    ),
  };
}

export function renderSite(
  source: Site,
  lang: Site['i18n']['main'],
  editor?: EditorView,
  switcher?: SwitcherView,
  preview = editor !== undefined,
) {
  const site = editor === undefined ? asPublished(source) : source;
  const { theme } = site;
  const sections = site.sections.filter((section) => !section.hidden);
  const blockSite: BlockSite = { theme, sections: site.sections, apps: site.apps };
  const links = site.sections.map(linkKey).join('|');
  const lead = { pc: firstOn(site, 'pc'), cel: firstOn(site, 'cel') };
  const custom = customLooks(site);
  const styles = compileSiteStyles(sections, theme, customInks(site));
  return (
    <LooksContext value={styles.looks}>
      <div
        className="mb-site"
        lang={lang}
        data-title-case={theme.titleCase}
        data-button={theme.button}
        data-nav-size={site.nav.size}
        data-nav-logo={site.nav.logo.size}
        data-nav-style={site.nav.style}
        data-nav-layout={site.nav.layout}
        data-nav-ann={announcementOn(site) || undefined}
        {...custom.attributes}
        style={{ ...pageStyle(theme), ...custom.variables }}
      >
        {switcher?.position === 'top' && <LanguageSwitcher view={switcher} />}
        <NavView
          site={site}
          lang={lang}
          links={links}
          backdrops={`${backdropOf(lead.pc)}|${backdropOf(lead.cel)}`}
        />
        {sections.map((section, index) => {
          const selected = editor?.selectedId === section.id;
          return (
            <SectionView
              key={section.id}
              section={section}
              next={sections[index + 1]}
              site={blockSite}
              links={links}
              lang={lang}
              lead={{ pc: lead.pc?.id === section.id, cel: lead.cel?.id === section.id }}
              editor={editor !== undefined}
              selected={selected}
              picked={selected ? editor.picked : null}
              hintId={editor?.hintId}
              free={editor?.free}
              freePicked={selected ? (editor.freePicked ?? null) : null}
              styleCss={styles.css.get(section.id) ?? ''}
            />
          );
        })}
        {switcher?.position === 'footer' && <LanguageSwitcher view={switcher} />}
        {floating(site, lang, preview)}
      </div>
    </LooksContext>
  );
}
