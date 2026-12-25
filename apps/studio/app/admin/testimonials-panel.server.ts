import { messageIdSchema, testimonialAction } from '@marea/apps-kit';
import {
  countTestimonials,
  deleteTestimonial,
  listTestimonials,
  setTestimonialStatus,
} from '@marea/db';
import { LIMITS } from '@marea/schema';
import type { z } from 'zod';
import { refused } from './module-action.server.ts';
import { moduleStaysOpen, openPanel, scopeOf } from './panel.server.ts';

export async function panelTestimonials(
  userId: string,
  rawSiteId: string | undefined,
  rawBefore: string | null,
) {
  const { panel } = await openPanel(userId, rawSiteId, 'testimonials');
  const before = messageIdSchema.safeParse(rawBefore).data;
  const { testimonials, next } = await listTestimonials(scopeOf(), panel.siteId, {
    before,
    size: LIMITS.testimonialPageSize,
  });
  return {
    ...panel,
    testimonials,
    next,
    paged: before !== undefined,
    counts: await countTestimonials(scopeOf(), panel.siteId),
  };
}

const notFound = () => new Response(null, { status: 404 });

const STATUS_OF = { approve: 'approved', refuse: 'refused' } as const;

function applied(
  scope: ReturnType<typeof scopeOf>,
  siteId: string,
  action: z.infer<typeof testimonialAction>,
) {
  if (action.action === 'delete') {
    return deleteTestimonial(scope, siteId, action.testimonialId, action.live === true);
  }
  const confirmed = action.action === 'refuse' && action.live === true;
  return setTestimonialStatus(
    scope,
    siteId,
    action.testimonialId,
    STATUS_OF[action.action],
    confirmed,
  );
}

export async function runTestimonialAction(
  userId: string,
  rawSiteId: string | undefined,
  input: unknown,
) {
  const { panel } = await openPanel(userId, rawSiteId, 'testimonials');
  const parsed = testimonialAction.safeParse(input);
  if (!parsed.success) return refused('request.invalid');
  const action = parsed.data;
  const scope = scopeOf();
  const outcome = await applied(scope, panel.siteId, action);
  if (outcome === 'missing') throw notFound();
  if (outcome === 'conflict') return refused('testimonial.changed');
  return { ok: true, open: await moduleStaysOpen(userId, rawSiteId, 'testimonials') } as const;
}
