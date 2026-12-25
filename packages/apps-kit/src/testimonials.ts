import { LIMITS, sectionSchema, testimonialItemId, type Site } from '@marea/schema';
import { z } from 'zod';
import { messageIdSchema } from './contact.ts';
import { publishedHost } from './published-host.ts';

export const testimonialAction = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('approve'), testimonialId: messageIdSchema }),
  z.strictObject({
    action: z.literal('refuse'),
    testimonialId: messageIdSchema,
    live: z.literal(true).optional(),
  }),
  z
    .strictObject({
      action: z.literal('delete'),
      testimonialId: messageIdSchema,
      confirm: z.literal(true).optional(),
      live: z.literal(true).optional(),
    })
    .refine((action) => action.confirm === true || action.live === true),
]);

export const publishedTestimonialForm = (published: unknown): boolean =>
  publishedHost(published, 'testimonial_requests', 'testimonials', true) !== undefined;

export interface ApprovedTestimonial {
  id: string;
  author: string;
  role: string;
  text: string;
  showName: boolean;
}

export const approvedTestimonialsAnswer = z.object({
  more: z.boolean(),
  testimonials: z.array(
    z.strictObject({
      id: messageIdSchema,
      author: z.string(),
      role: z.string(),
      text: z.string(),
      showName: z.boolean(),
    }),
  ),
});

export const isTestimonialAdded = (
  items: readonly { id: string }[],
  submissionId: string,
): boolean => items.some((item) => item.id === testimonialItemId(submissionId));

function itemOf(entry: ApprovedTestimonial, anonymous: string) {
  const named = entry.showName;
  return {
    id: testimonialItemId(entry.id),
    text: entry.text,
    author: named ? entry.author : anonymous,
    ...(named && entry.role !== '' ? { role: entry.role } : {}),
  };
}

export function addApprovedTestimonials(
  site: Site,
  sectionId: string,
  chosen: readonly ApprovedTestimonial[],
  anonymous: string,
): Site {
  const section = site.sections.find((candidate) => candidate.id === sectionId);
  if (section?.type !== 'testimonials') return site;
  const taken = new Set(section.items.map((item) => item.id));
  const room = LIMITS.testimonials - section.items.length;
  const fresh = chosen
    .filter((entry) => !taken.has(testimonialItemId(entry.id)))
    .filter((entry, index, all) => all.findIndex((other) => other.id === entry.id) === index)
    .slice(0, Math.max(0, room))
    .map((entry) => itemOf(entry, anonymous));
  if (fresh.length === 0) return site;
  const next = sectionSchema.safeParse({ ...section, items: [...section.items, ...fresh] });
  if (!next.success) return site;
  return {
    ...site,
    sections: site.sections.map((entry) => (entry === section ? next.data : entry)),
  };
}
