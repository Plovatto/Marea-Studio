import { acceptsStatistics, isKnownBot } from '@marea/apps-kit';
import { closedLimit, consumeDailyLimit, countSiteEvent, openSiteScope, utcDay } from '@marea/db';
import { LIMITS, statisticsRequestSchema } from '@marea/schema';
import { readBody, refuse } from './public-response.server.ts';
import {
  answerVisitor,
  readPublishedJson,
  type PublishedDeps,
  type Visitor,
} from './public-visitor.server.ts';
import { sharedBrake, type Brake } from './statistics-brake.server.ts';
import { ipOf, sourceKeyOf, sourceOf } from './visitor-source.server.ts';

const MAX_BODY_BYTES = 256;

export interface StatisticsDeps extends PublishedDeps {
  brake?: Brake;
}

const accepted = () =>
  Response.json({ ok: true }, { status: 202, headers: { 'cache-control': 'no-store' } });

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
  const source = sourceOf(ipOf(request));
  if (!brake.allow(siteId, source, now) || !brake.allowAcrossSites(source, now)) {
    return refuse(429, 'request.rate_limited');
  }
  if (brake.pastFreeDay(source, day)) {
    const perIp = {
      key: `statistics:ip-day:${await sourceKeyOf(request)}`,
      max: LIMITS.statisticsPerIpPerDay,
      now,
    };
    if (!(await consumeDailyLimit(deps.env.DB, perIp))) return refuse(429, 'request.rate_limited');
  }
  const published = await readPublishedJson(deps, siteId);
  if (!acceptsStatistics(published, input.data)) return refuse(409, 'statistics.unavailable');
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
