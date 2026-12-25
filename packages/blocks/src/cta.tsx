import { ActionLink, ActionRow, scrollTarget } from './action-link.tsx';
import { Heading } from './heading.tsx';
import type { BlockProps } from './types.ts';

export function Cta({ section, site }: Readonly<BlockProps<'cta'>>) {
  const { content, hide, offsets } = section;
  return (
    <div className="mb-stack">
      <Heading content={content} hide={hide} offsets={offsets} />
      {hide.botoes ? null : (
        <ActionRow mark={{ field: 'button', part: 'botoes', focusable: false }}>
          <ActionLink
            text={content.button}
            target={scrollTarget(site, section, 'pricing')}
            look={site.theme.button}
            theme={site.theme}
            stat={`${section.id}.button`}
          />
        </ActionRow>
      )}
    </div>
  );
}
