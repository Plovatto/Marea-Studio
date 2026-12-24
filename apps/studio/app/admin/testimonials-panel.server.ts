import { messageIdSchema, testimonialAction } from '@marea/apps-kit';
import {
  countTestimonials,
  deleteTestimonial,
  listTestimonials,
  setTestimonialStatus,
} from '@marea/db';
import { LIMITS } from '@marea/schema';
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
  if (action.action === 'delete') {
    if (!(await deleteTestimonial(scope, panel.siteId, action.testimonialId))) throw notFound();
  } else {
    const status = action.action === 'approve' ? 'approved' : 'refused';
    const outcome = await setTestimonialStatus(scope, panel.siteId, action.testimonialId, status);
    if (outcome === 'missing') throw notFound();
  }
  return { ok: true, open: await moduleStaysOpen(userId, rawSiteId, 'testimonials') } as const;
}
