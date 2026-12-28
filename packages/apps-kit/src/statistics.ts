import { NAV_BUTTON, type StatisticsRequest } from '@marea/schema';
import { z } from 'zod';

const publishedSite = z.object({
  apps: z.record(z.string(), z.unknown()),
  nav: z.object({ showButton: z.boolean(), button: z.object({ text: z.string() }) }),
  sections: z.array(
    z.object({
      id: z.string(),
      type: z.string(),
      name: z.string().optional(),
      hidden: z.boolean(),
      hide: z.object({ botoes: z.boolean().optional(), btn2: z.boolean().optional() }),
      content: z.record(z.string(), z.unknown()),
    }),
  ),
});

const enabledApp = z.object({ enabled: z.literal(true) });

export const STATISTICS_FLAG = 'statistics';

export const statisticsFlagOf = (site: {
  apps: { statistics?: { enabled: boolean } | undefined };
}): string => (site.apps.statistics?.enabled === true ? '1' : '0');

export type StatisticsFlagState = 'on' | 'off' | 'unknown';

const FLAG_STATES: Readonly<Record<string, StatisticsFlagState>> = { '1': 'on', '0': 'off' };

export const statisticsFlagState = (flag: string | undefined): StatisticsFlagState =>
  (flag !== undefined && Object.hasOwn(FLAG_STATES, flag) ? FLAG_STATES[flag] : undefined) ??
  'unknown';

export interface StatisticsButton {
  id: string;
  text: string;
  section: string | null;
}

const KNOWN_BOTS =
  /(?<!cu)bot|crawl|spider|slurp|headless|lighthouse|facebookexternalhit|pingdom|uptime|monitor|curl|wget|python|undici|node-fetch/iu;

export const isKnownBot = (userAgent: string | null): boolean =>
  userAgent === null || userAgent.trim() === '' || KNOWN_BOTS.test(userAgent);

const textOf = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

const SLOTS = {
  hero: [
    { slot: 'cta', field: 'cta' },
    { slot: 'cta2', field: 'cta2' },
  ],
  cta: [{ slot: 'button', field: 'button' }],
} as const;

const isSlotted = (type: string): type is keyof typeof SLOTS => Object.hasOwn(SLOTS, type);

type PublishedSite = z.infer<typeof publishedSite>;

function buttonsOf(site: PublishedSite): StatisticsButton[] {
  const buttons: StatisticsButton[] = [];
  if (site.nav.showButton && textOf(site.nav.button.text) !== '') {
    buttons.push({ id: NAV_BUTTON, text: site.nav.button.text.trim(), section: null });
  }
  for (const section of site.sections) {
    if (section.hidden || !isSlotted(section.type) || section.hide.botoes === true) continue;
    for (const { slot, field } of SLOTS[section.type]) {
      const text = textOf(section.content[field]);
      if (text === '' || (slot === 'cta2' && section.hide.btn2 === true)) continue;
      buttons.push({ id: `${section.id}.${slot}`, text, section: section.name ?? '' });
    }
  }
  return buttons;
}

export function statisticsButtons(published: unknown): StatisticsButton[] {
  const site = publishedSite.safeParse(published);
  return site.success ? buttonsOf(site.data) : [];
}

export function acceptsStatistics(published: unknown, request: StatisticsRequest): boolean {
  const site = publishedSite.safeParse(published);
  if (!site.success || !enabledApp.safeParse(site.data.apps.statistics).success) return false;
  return (
    request.kind === 'visit' || buttonsOf(site.data).some((button) => button.id === request.button)
  );
}
