import type { Site } from '@marea/schema';
import { Benefits } from './benefits.tsx';
import { pagePalette } from './colors.ts';
import { Cta } from './cta.tsx';
import { Faq } from './faq.tsx';
import { Hero } from './hero.tsx';
import { Pricing } from './pricing.tsx';
import { announcementOn, firstOn } from './nav-palette.ts';
import { SectionFrame } from './section-frame.tsx';
import { SiteNav } from './site-nav.tsx';
import { Steps } from './steps.tsx';
import { themeVariables, type Variables } from './theme.ts';
import type { Section } from './types.ts';

export class UnknownSectionError extends Error {
  override name = 'UnknownSectionError';

  constructor(type: string) {
    super(`unknown section type: ${type}`);
  }
}

function content(section: Section, site: Site, lang: Site['i18n']['main']) {
  switch (section.type) {
    case 'hero':
      return <Hero section={section} site={site} />;
    case 'cta':
      return <Cta section={section} site={site} />;
    case 'benefits':
      return <Benefits section={section} site={site} />;
    case 'how_it_works':
      return <Steps section={section} site={site} />;
    case 'pricing':
      return <Pricing section={section} site={site} lang={lang} />;
    case 'faq':
      return <Faq section={section} site={site} />;
    default:
      throw new UnknownSectionError((section as { type: string }).type);
  }
}

function alignment(section: Section) {
  if (section.type !== 'hero') return section.align;
  return section.variant === 'centro' ? 'center' : 'left';
}

export function renderSite(site: Site, lang: Site['i18n']['main']) {
  const { theme } = site;
  const sections = site.sections.filter((section) => !section.hidden);
  const page = pagePalette(theme.pageBg, theme.accent);
  const style: Variables = {
    ...themeVariables(theme),
    background: page.background,
    color: page.fg,
  };
  return (
    <div
      className="mb-site"
      lang={lang}
      data-title-case={theme.titleCase}
      data-button={theme.button}
      data-nav-size={site.nav.size}
      data-nav-logo={site.nav.logo.size}
      data-nav-style={site.nav.style}
      data-nav-layout={site.nav.layout}
      data-nav-ann={announcementOn(site) || undefined}
      style={style}
    >
      <SiteNav site={site} lang={lang} />
      {sections.map((section, index) => (
        <SectionFrame
          key={section.id}
          section={section}
          next={sections[index + 1]}
          theme={theme}
          align={alignment(section)}
          lead={{
            pc: firstOn(site, 'pc')?.id === section.id,
            cel: firstOn(site, 'cel')?.id === section.id,
          }}
        >
          {content(section, site, lang)}
        </SectionFrame>
      ))}
    </div>
  );
}
