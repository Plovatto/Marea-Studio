import { ActionLink, ActionRow, scrollTarget } from './action-link.tsx';
import { moved } from './offsets.ts';
import { Text } from './text.tsx';
import type { BlockProps } from './types.ts';

export function Hero({ section, site }: Readonly<BlockProps<'hero'>>) {
  const { content, hide, offsets, variant } = section;
  const { theme } = site;
  return (
    <div className="mb-hero">
      <div className="mb-stack">
        <Text
          as="span"
          className="mb-eyebrow"
          value={content.eyebrow}
          hidden={hide.selo}
          mark={{ field: 'eyebrow', part: 'selo' }}
          offset={offsets.selo}
        />
        <Text
          as="h1"
          className="mb-title"
          value={content.title}
          hidden={hide.titulo}
          mark={{ field: 'title', part: 'titulo' }}
          offset={offsets.titulo}
        />
        <Text
          as="p"
          className="mb-lead"
          value={content.subtitle}
          hidden={hide.texto}
          mark={{ field: 'subtitle', part: 'texto' }}
          offset={offsets.texto}
        />
        {hide.botoes ? null : (
          <ActionRow
            mark={{ field: 'cta', part: 'botoes', focusable: false }}
            offset={offsets.botoes}
          >
            <ActionLink
              text={content.cta}
              target={scrollTarget(site, section, 'cta')}
              look={theme.button}
              theme={theme}
              arrow={theme.buttonArrow}
              stat={`${section.id}.cta`}
            />
            {hide.btn2 ? null : (
              <ActionLink
                text={content.cta2}
                target={scrollTarget(site, section, 'pricing')}
                look="secundario"
                theme={theme}
                stat={`${section.id}.cta2`}
              />
            )}
          </ActionRow>
        )}
      </div>
      {variant === 'split' && !hide.midia ? (
        <div className="mb-visual" aria-hidden="true" {...moved(offsets.midia)} />
      ) : null}
    </div>
  );
}
