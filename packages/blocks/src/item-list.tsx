import type { ReactNode } from 'react';
import { Heading } from './heading.tsx';
import type { Section } from './types.ts';

type ListSection = Extract<
  Section,
  { type: 'benefits' | 'how_it_works' | 'pricing' | 'faq' | 'tilt_cards' | 'testimonials' }
>;

interface ItemListProps {
  section: ListSection;
  as: 'ul' | 'ol';
  columns: number;
  children: ReactNode;
  footer?: ReactNode;
}

export const gridColumns = (count: number) => Math.min(count, 3);

export function ItemList({
  section,
  as: List,
  columns,
  children,
  footer,
}: Readonly<ItemListProps>) {
  return (
    <div className="mb-stack">
      <Heading content={section.content} hide={section.hide} offsets={section.offsets} />
      {section.hide.itens ? null : (
        <List className="mb-grid" data-columns={columns}>
          {children}
        </List>
      )}
      {section.hide.itens ? null : footer}
    </div>
  );
}
