import type { Locale } from '@marea/i18n';
import { NAV_BUTTON } from '@marea/schema/values';
import type { Site } from '@marea/schema';
import { onColor } from './colors.ts';
import { useContext, useId } from 'react';
import { ActionLink, navTarget } from './action-link.tsx';
import { translate } from './labels.ts';
import { NavLogo } from './nav-logo.tsx';
import { NavSocial } from './nav-social.tsx';
import { announcementOn, navVariables } from './nav-palette.ts';
import { LooksContext } from './section-looks.ts';

function Announcement({
  announcement,
  lang,
  id,
}: Readonly<{ announcement: Site['nav']['announcement']; lang: Locale; id: string }>) {
  const { text, color, closable, marquee } = announcement;
  return (
    <>
      {closable ? (
        <input
          id={id}
          className="mb-ann-off"
          type="checkbox"
          aria-label={translate(lang, 'nav.dismiss')}
        />
      ) : null}
      <div
        className="mb-announce"
        data-marquee={marquee || undefined}
        data-closable={closable || undefined}
        role={marquee && !closable ? 'group' : undefined}
        tabIndex={marquee && !closable ? 0 : undefined}
        aria-label={marquee && !closable ? translate(lang, 'nav.announcement') : undefined}
        style={{ background: color, color: onColor(color) }}
      >
        <span className="mb-announce-text">{text}</span>
        {closable ? (
          <label className="mb-ann-close" htmlFor={id} aria-hidden="true">
            ×
          </label>
        ) : null}
      </div>
    </>
  );
}

export function SiteNav({ site, lang }: Readonly<{ site: Site; lang: Locale }>) {
  const { nav, theme } = site;
  const id = useId();
  const looks = useContext(LooksContext);
  const home = site.sections.find((section) => !section.hidden && section.showOn === 'todos');
  const links = nav.links.flatMap((link) => {
    const target = navTarget(site, link.targetSectionId);
    return target ? [{ text: link.text, target }] : [];
  });
  const buttonTarget = navTarget(site, nav.button.targetSectionId);
  const announce = announcementOn(site);
  const brand = <NavLogo logo={nav.logo} brand={nav.brand} />;
  return (
    <header
      className="mb-header"
      data-style={nav.style}
      data-layout={nav.layout}
      data-size={nav.size}
      data-link-style={nav.linkStyle}
      data-sticky={nav.sticky || undefined}
      style={navVariables(site, looks)}
    >
      {announce ? (
        <Announcement announcement={nav.announcement} lang={lang} id={`${id}-ann`} />
      ) : null}
      <nav className="mb-nav" data-mobile={nav.mobile} aria-label={translate(lang, 'nav.main')}>
        {home ? (
          <a className="mb-brand" href={`#${home.id}`}>
            {brand}
          </a>
        ) : (
          <span className="mb-brand">{brand}</span>
        )}
        {nav.mobile === 'menu' ? (
          <>
            <input
              id={`${id}-menu`}
              className="mb-nav-toggle"
              type="checkbox"
              aria-label={translate(lang, 'nav.menu')}
            />
            <label className="mb-burger" htmlFor={`${id}-menu`} aria-hidden="true">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
              >
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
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
          <div className="mb-nav-right">
            <NavSocial links={nav.social} />
            {nav.showButton && buttonTarget ? (
              <span className="mb-nav-cta" data-show={buttonTarget.showOn}>
                <ActionLink
                  text={nav.button.text}
                  target={buttonTarget.id}
                  look={nav.style === 'colorido' ? 'contraste' : theme.button}
                  theme={{ ...theme, buttonSize: 'p' }}
                  stat={NAV_BUTTON}
                />
              </span>
            ) : null}
          </div>
        </div>
      </nav>
    </header>
  );
}
