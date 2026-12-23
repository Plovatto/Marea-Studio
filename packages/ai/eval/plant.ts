import { siteSchema, type Site } from '@marea/schema';

export const plant = (site: Site, text: string): Site =>
  siteSchema.parse({
    ...site,
    sections: site.sections.map((section) => {
      if (section.type === 'hero') {
        return { ...section, content: { ...section.content, subtitle: text } };
      }
      if (section.type !== 'faq') return section;
      return { ...section, items: section.items.map((item) => ({ ...item, answer: text })) };
    }),
  });
