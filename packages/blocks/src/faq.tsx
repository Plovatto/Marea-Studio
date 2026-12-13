import { ItemList } from './item-list.tsx';
import type { BlockProps } from './types.ts';

export function Faq({ section }: Readonly<BlockProps<'faq'>>) {
  return (
    <ItemList section={section} as="ul" columns={1}>
      {section.items.map((item) => (
        <li key={item.id}>
          <details className="mb-question">
            <summary>
              <span>{item.question}</span>
              <span className="mb-sign" aria-hidden="true">
                +
              </span>
            </summary>
            <p className="mb-item-text">{item.answer}</p>
          </details>
        </li>
      ))}
    </ItemList>
  );
}
