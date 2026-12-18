import type { Locale } from '@marea/i18n';
import type { Site } from '@marea/schema';
import { onColor } from './colors.ts';
import { ActionLink } from './action-link.tsx';
import { translate } from './labels.ts';
import { NavLogo } from './nav-logo.tsx';
import { navVariables } from './nav-palette.ts';
import type { Section } from './types.ts';

const reachable = (sections: readonly Section[], id: string | undefined) =>
  id === undefined ? undefined : sections.find((entry) => entry.id === id);

function Announcement({
  announcement,
  lang,
}: Readonly<{ announcement: Site['nav']['announcement']; lang: Locale }>) {
  const { text, color, closable, marquee } = announcement;
  return (
    <>
      {closable ? (
        <input
          id="mb-ann-off"
          className="mb-ann-off"
          type="checkbox"
          aria-label={translate(lang, 'nav.dismiss')}
        />
      ) : null}
      <div
        className="mb-announce"
        data-marquee={marquee || undefined}
        style={{ background: color, color: onColor(color) }}
      >
        <div className="mb-announce-track">
          <span className="mb-announce-text">{text}</span>
          {marquee ? (
            <span className="mb-announce-text" aria-hidden="true">
              {text}
            </span>
          ) : null}
        </div>
        {closable ? (
          <label className="mb-ann-close" htmlFor="mb-ann-off" aria-hidden="true">
            ×
          </label>
        ) : null}
      </div>
    </>
  );
}

export function SiteNav({ site, lang }: Readonly<{ site: Site; lang: Locale }>) {
  const { nav, theme } = site;
  const sections = site.sections.filter((section) => !section.hidden);
  const first = sections[0];
  const links = nav.links.flatMap((link) => {
    const target = reachable(sections, link.targetSectionId);
    return target ? [{ text: link.text, target }] : [];
  });
  const buttonTarget =
    reachable(sections, nav.button.targetSectionId) ??
    (nav.button.targetSectionId === undefined
      ? sections.find((entry) => entry.type === 'cta')
      : undefined);
  const announce = nav.announcement.on && nav.announcement.text !== '';
  return (
    <header
      className="mb-header"
      data-style={nav.style}
      data-layout={nav.layout}
      data-size={nav.size}
      data-link-style={nav.linkStyle}
      data-sticky={nav.sticky || undefined}
      style={navVariables(site, first)}
    >
      {announce ? <Announcement announcement={nav.announcement} lang={lang} /> : null}
      <nav className="mb-nav" data-mobile={nav.mobile} aria-label={translate(lang, 'nav.main')}>
        {first ? (
          <a className="mb-brand" href={`#${first.id}`}>
            <NavLogo logo={nav.logo} brand={nav.brand} />
          </a>
        ) : (
          <span className="mb-brand">
            <NavLogo logo={nav.logo} brand={nav.brand} />
          </span>
        )}
        {nav.mobile === 'menu' ? (
          <>
            <input
              id="mb-nav-toggle"
              className="mb-nav-toggle"
              type="checkbox"
              aria-label={translate(lang, 'nav.menu')}
            />
            <label className="mb-burger" htmlFor="mb-nav-toggle" aria-hidden="true">
              <span className="mb-burger-bars" />
              {translate(lang, 'nav.menu')}
            </label>
          </>
        ) : null}
        <div className="mb-nav-panel">
          <ul className="mb-nav-links">
            {links.map(({ text, target }, index) => (
              <li key={`${String(index)}-${target.id}`} data-show={target.showOn}>
                <a className="mb-nav-link" href={`#${target.id}`}>
                  {text}
                </a>
              </li>
            ))}
          </ul>
          {nav.showButton && buttonTarget ? (
            <span className="mb-nav-cta" data-show={buttonTarget.showOn}>
              <ActionLink
                text={nav.button.text}
                target={buttonTarget.id}
                look={nav.style === 'colorido' ? 'contraste' : theme.button}
                theme={theme}
              />
            </span>
          ) : null}
        </div>
      </nav>
    </header>
  );
}
