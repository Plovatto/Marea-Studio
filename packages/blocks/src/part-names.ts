import { hostsLiveForm } from '@marea/schema/values';
import type { HostedAppId, Site } from '@marea/schema';

export const PART_NAMES = [
  'booking-live',
  'contact-live',
  'newsletter-live',
  'testimonial-live',
  'subscribe-dialog',
  'card-deck',
  'card-fan',
  'carousel',
  'scratch-card',
  'prize-wheel',
  'gravity-tags',
] as const;

export type PartName = (typeof PART_NAMES)[number];

const PART_OF_APP = {
  booking: 'booking-live',
  contact_form: 'contact-live',
  mailing_list: 'newsletter-live',
  testimonial_requests: 'testimonial-live',
  plans: 'subscribe-dialog',
} as const satisfies Partial<Record<HostedAppId, PartName>>;

const PART_OF_SECTION = {
  card_stack: 'card-deck',
  card_fan: 'card-fan',
  carousel: 'carousel',
  scratch_card: 'scratch-card',
  prize_wheel: 'prize-wheel',
  gravity_tags: 'gravity-tags',
} as const satisfies Partial<Record<Site['sections'][number]['type'], PartName>>;

type PartedApp = keyof typeof PART_OF_APP;
type PartedSection = keyof typeof PART_OF_SECTION;

const APPS = Object.keys(PART_OF_APP) as PartedApp[];

const isPartedSection = (type: string): type is PartedSection => type in PART_OF_SECTION;

export function partNamesOf(site: Pick<Site, 'apps' | 'sections'>): PartName[] {
  const ofApps = APPS.filter((app) => hostsLiveForm(site, app)).map((app) => PART_OF_APP[app]);
  const ofSections = site.sections.flatMap((section) =>
    !section.hidden && isPartedSection(section.type) ? [PART_OF_SECTION[section.type]] : [],
  );
  return [...new Set([...ofApps, ...ofSections])];
}
