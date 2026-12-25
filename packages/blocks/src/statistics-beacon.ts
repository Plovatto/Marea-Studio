import {
  STATISTICS_PATH,
  statisticsButtonIdSchema,
  type Site,
  type StatisticsRequest,
} from '@marea/schema';
import { postVisitor } from './visitor-post.ts';

const BUTTON_SELECTOR = '[data-stat]';

const nothing = () => undefined;

const isPrerendering = (page: Document) => 'prerendering' in page && page.prerendering === true;

export function startStatistics(
  site: Pick<Site, 'apps'>,
  frame: string | undefined,
  page: Document,
): () => void {
  if (frame === undefined || site.apps.statistics?.enabled !== true) return nothing;
  const sent = new Set<string>();
  const send = (event: StatisticsRequest) => {
    const key = event.kind === 'click' ? event.button : event.kind;
    if (sent.has(key)) return;
    sent.add(key);
    void postVisitor(frame, STATISTICS_PATH, event, true);
  };
  const onClick = (event: MouseEvent) => {
    const target = event.target instanceof Element ? event.target.closest(BUTTON_SELECTOR) : null;
    const button = statisticsButtonIdSchema.safeParse(target?.getAttribute('data-stat'));
    if (button.success) send({ kind: 'click', button: button.data });
  };
  const visit = () => {
    send({ kind: 'visit' });
  };
  if (isPrerendering(page)) page.addEventListener('prerenderingchange', visit, { once: true });
  else visit();
  page.addEventListener('click', onClick);
  return () => {
    page.removeEventListener('click', onClick);
    page.removeEventListener('prerenderingchange', visit);
  };
}
