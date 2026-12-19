import type { ReactNode } from 'react';
import { Heading } from './heading.tsx';
import { Text } from './text.tsx';
import type { Section } from './types.ts';

type InteractiveSection = Extract<
  Section,
  {
    type:
      | 'card_stack'
      | 'card_fan'
      | 'carousel'
      | 'scratch_card'
      | 'prize_wheel'
      | 'gravity_tags'
      | 'before_after'
      | 'countdown';
  }
>;

export const regionProps = (
  section: InteractiveSection,
  role: string,
  tabIndex: number | undefined,
) => ({
  role: 'region',
  tabIndex,
  'aria-roledescription': role,
  'aria-label': section.content.title?.length ? section.content.title : role,
});

interface InteractiveProps {
  section: InteractiveSection;
  hint?: string | undefined;
  said?: string;
  children: ReactNode;
}

export function Interactive({ section, hint, said, children }: Readonly<InteractiveProps>) {
  return (
    <div className="mb-stack">
      <Heading content={section.content} hide={section.hide} offsets={section.offsets} />
      {section.hide.itens ? null : (
        <>
          {children}
          {hint === undefined ? null : <p className="mb-hint">{hint}</p>}
          {said === undefined ? null : (
            <p className="mb-live" aria-live="polite">
              {said}
            </p>
          )}
        </>
      )}
    </div>
  );
}

interface CardBodyProps {
  item: Readonly<{ id: string; title: string; text: string }>;
  index?: number;
}

export function CardBody({ item, index }: Readonly<CardBodyProps>) {
  return (
    <>
      {index === undefined ? null : (
        <span className="mb-number" aria-hidden="true">
          {String(index + 1).padStart(2, '0')}
        </span>
      )}
      <Text
        as="h3"
        className="mb-item-title"
        value={item.title}
        mark={{ field: 'title', item: item.id }}
      />
      <Text
        as="p"
        className="mb-item-text"
        value={item.text}
        mark={{ field: 'text', item: item.id }}
      />
    </>
  );
}
