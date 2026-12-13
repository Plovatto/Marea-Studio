import { ActionLink, scrollTarget } from './action-link.tsx';
import { Text } from './text.tsx';
import type { BlockProps } from './types.ts';

export function Cta({ section, site }: Readonly<BlockProps<'cta'>>) {
  const { content, hide } = section;
  return (
    <div className="mb-stack">
      <Text as="h2" className="mb-title" value={content.title} hidden={hide.titulo} />
      <Text as="p" className="mb-lead" value={content.subtitle} hidden={hide.texto} />
      {hide.botoes ? null : (
        <div className="mb-actions">
          <ActionLink
            text={content.button}
            target={scrollTarget(site, section, 'pricing')}
            look={site.theme.button}
            theme={site.theme}
          />
        </div>
      )}
    </div>
  );
}
