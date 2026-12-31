import {
  acceptsStatistics,
  isKnownBot,
  STATISTICS_FLAG,
  statisticsFlagState,
} from '@marea/apps-kit';
import { closedLimit, countSiteEvent, openSiteScope, utcDay } from '@marea/db';
import {
  LIMITS,
  publishedKey,
  statisticsRequestSchema,
  type StatisticsRequest,
} from '@marea/schema';
import { refuse } from '../lib/responses.server.ts';
import { readBody } from './public-response.server.ts';
import {
  answerVisitor,
  readPublishedJson,
  type PublishedDeps,
  type Visitor,
} from './public-visitor.server.ts';
import { sharedBrake, type Brake } from './statistics-brake.server.ts';
import { ipOf, networkOf, sourceOf, spendSourceDay } from './visitor-source.server.ts';

const MAX_BODY_BYTES = 256;

export interface StatisticsDeps extends PublishedDeps {
  brake?: Brake;
}

const accepted = () =>
  Response.json({ ok: true }, { status: 202, headers: { 'cache-control': 'no-store' } });

async function withinSourceCaps(
  request: Request,
  deps: StatisticsDeps,
  brake: Brake,
  now: number,
): Promise<boolean> {
  const ip = ipOf(request);
  const [source, network, day] = [sourceOf(ip), networkOf(ip), utcDay(now)];
  if (!brake.pastFreeDay(network, day)) return true;
  const closedBy = await spendSourceDay({
    d1: deps.env.DB,
    request,
    now,
    scope: 'statistics',
    perSource: LIMITS.statisticsPerIpPerDay,
    perNetwork: LIMITS.statisticsPerNetworkPerDay,
  });
  if (closedBy === undefined) return true;
  brake.closeSource(closedBy === 'source' ? source : network, day);
  return false;
}

async function acceptedByPublishedCopy(
  deps: StatisticsDeps,
  siteId: string,
  event: StatisticsRequest,
): Promise<boolean> {
  const stored = await deps.env.BUCKET.head(publishedKey(siteId));
  if (stored === null) return false;
  const flag = statisticsFlagState(stored.customMetadata?.[STATISTICS_FLAG]);
  if (flag === 'off') return false;
  if (flag === 'on' && event.kind === 'visit') return true;
  return acceptsStatistics(await readPublishedJson(deps, siteId), event);
}

async function receive(request: Request, visitor: Visitor, deps: StatisticsDeps) {
  const body = await readBody(request, MAX_BODY_BYTES);
  if (body === 'too_large') return refuse(413, 'request.invalid');
  const input = statisticsRequestSchema.safeParse(body);
  if (!input.success) return refuse(400, 'request.invalid');
  if (isKnownBot(request.headers.get('user-agent'))) return accepted();
  const brake = deps.brake ?? sharedBrake;
  const now = deps.now();
  const day = utcDay(now);
  const { siteId } = visitor;
  if (brake.isClosed(siteId, day)) return refuse(429, 'request.rate_limited');
  const ip = ipOf(request);
  const source = sourceOf(ip);
  const network = networkOf(ip);
  if (brake.isSourceClosed(source, day) || brake.isSourceClosed(network, day)) {
    return refuse(429, 'request.rate_limited');
  }
  if (!brake.allow(siteId, source, now) || !brake.allowAcrossSites(source, now)) {
    return refuse(429, 'request.rate_limited');
  }
  if (!(await acceptedByPublishedCopy(deps, siteId, input.data))) {
    return refuse(409, 'statistics.unavailable');
  }
  if (!(await withinSourceCaps(request, deps, brake, now)))
    return refuse(429, 'request.rate_limited');
  const scope = openSiteScope({ d1: deps.env.DB, now: deps.now });
  const outcome = await countSiteEvent(scope, siteId, input.data);
  if (outcome === 'limit') {
    const by = await closedLimit(scope, siteId);
    if (by !== undefined) brake.close(siteId, by, day);
    return refuse(429, 'request.rate_limited');
  }
  return accepted();
}

export const countStatistics = (request: Request, deps: StatisticsDeps): Promise<Response> =>
  answerVisitor(request, deps, (visitor) => receive(request, visitor, deps));
