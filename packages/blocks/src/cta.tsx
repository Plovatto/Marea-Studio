import { ActionLink, scrollTarget } from './action-link.tsx';
import { Heading } from './heading.tsx';
import type { BlockProps } from './types.ts';

export function Cta({ section, site }: Readonly<BlockProps<'cta'>>) {
  const { content, hide } = section;
  return (
    <div className="mb-stack">
      <Heading content={content} hide={hide} />
      {hide.botoes ? null : (
        <div className="mb-actions">
          <ActionLink
            text={content.button}
            target={scrollTarget(site, section, 'pricing')}
            look={site.theme.button}
            theme={site.theme}
            mark={{ field: 'button', part: 'botoes' }}
          />
        </div>
      )}
    </div>
  );
}
