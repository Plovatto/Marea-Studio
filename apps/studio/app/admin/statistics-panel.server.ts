import { statisticsButtons } from '@marea/apps-kit';
import { readSiteStats } from '@marea/db';
import { statisticsRange } from '@marea/schema';
import { openPanel, scopeOf } from './panel.server.ts';

const HOME_RANGE = 7;

const totalsOf = (days: readonly { visits: number; clicks: number }[]) => ({
  visits: days.reduce((sum, entry) => sum + entry.visits, 0),
  clicks: days.reduce((sum, entry) => sum + entry.clicks, 0),
});

export async function homeStatistics(siteId: string) {
  const { days } = await readSiteStats(scopeOf(), siteId, HOME_RANGE);
  return totalsOf(days);
}

export async function panelStatistics(
  userId: string,
  rawSiteId: string | undefined,
  rawRange: string | null,
) {
  const { panel, published } = await openPanel(userId, rawSiteId, 'statistics');
  const range = statisticsRange(rawRange);
  const stats = await readSiteStats(scopeOf(), panel.siteId, range);
  const known = statisticsButtons(published);
  return {
    ...panel,
    range,
    days: stats.days,
    paused: stats.paused,
    totals: totalsOf(stats.days),
    buttons: stats.buttons.map(({ button, clicks }) => {
      const current = known.find((candidate) => candidate.id === button);
      return { id: button, clicks, text: current?.text ?? null, section: current?.section ?? null };
    }),
  };
}
