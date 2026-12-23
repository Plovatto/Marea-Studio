import { sectionSchema } from '@marea/schema';
import { createSection } from '../app/lib/sections.ts';

export function testimonialsWith(photo: string) {
  const section = createSection('testimonials', 'testimsec1', 'en');
  return sectionSchema.parse({
    ...section,
    items: section.items.map((item, index) => (index === 0 ? { ...item, photo } : item)),
  });
}
