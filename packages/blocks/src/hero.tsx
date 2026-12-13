import { ActionLink, scrollTarget } from './action-link.tsx';
import { Text } from './text.tsx';
import type { BlockProps } from './types.ts';

export function Hero({ section, site }: Readonly<BlockProps<'hero'>>) {
  const { content, hide, variant } = section;
  const { theme } = site;
  return (
    <div className="mb-hero">
      <div className="mb-stack">
        <Text as="span" className="mb-eyebrow" value={content.eyebrow} hidden={hide.selo} />
        <Text as="h1" className="mb-title" value={content.title} hidden={hide.titulo} />
        <Text as="p" className="mb-lead" value={content.subtitle} hidden={hide.texto} />
        {hide.botoes ? null : (
          <div className="mb-actions">
            <ActionLink
              text={content.cta}
              target={scrollTarget(site, section, 'cta')}
              look={theme.button}
              theme={theme}
              arrow={theme.buttonArrow}
            />
            {hide.btn2 ? null : (
              <ActionLink
                text={content.cta2}
                target={scrollTarget(site, section, 'pricing')}
                look="secundario"
                theme={theme}
              />
            )}
          </div>
        )}
      </div>
      {variant === 'split' && !hide.midia ? <div className="mb-visual" aria-hidden="true" /> : null}
    </div>
  );
}
