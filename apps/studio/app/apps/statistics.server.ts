import { acceptsStatistics, isKnownBot } from '@marea/apps-kit';
import { countSiteEvent, openSiteScope } from '@marea/db';
import { statisticsRequestSchema } from '@marea/schema';
import { readBody, refuse } from './public-response.server.ts';
import {
  answerVisitor,
  readPublishedJson,
  type PublishedDeps,
  type Visitor,
} from './public-visitor.server.ts';

const MAX_BODY_BYTES = 256;

const accepted = () =>
  Response.json({ ok: true }, { status: 202, headers: { 'cache-control': 'no-store' } });

async function receive(request: Request, visitor: Visitor, deps: PublishedDeps) {
  const body = await readBody(request, MAX_BODY_BYTES);
  if (body === 'too_large') return refuse(413, 'request.invalid');
  const input = statisticsRequestSchema.safeParse(body);
  if (!input.success) return refuse(400, 'request.invalid');
  if (isKnownBot(request.headers.get('user-agent'))) return accepted();
  const published = await readPublishedJson(deps, visitor.siteId);
  if (!acceptsStatistics(published, input.data)) return refuse(409, 'statistics.unavailable');
  const scope = openSiteScope({ d1: deps.env.DB, now: deps.now });
  const outcome = await countSiteEvent(scope, visitor.siteId, input.data);
  if (outcome === 'limit') return refuse(429, 'request.rate_limited');
  return accepted();
}

export const countStatistics = (request: Request, deps: PublishedDeps): Promise<Response> =>
  answerVisitor(request, deps, (visitor) => receive(request, visitor, deps));
