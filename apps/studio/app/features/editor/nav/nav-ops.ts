import { LIMITS, siteSchema, SOCIAL_HOSTS, type Site } from '@marea/schema';
import { withValue } from '../shared/index.ts';

type Nav = Site['nav'];
type Button = Nav['button'];
export type Network = keyof typeof SOCIAL_HOSTS;
export type LogoKind = 'texto' | 'ponto' | 'icone';

function editNav(site: Site, update: (nav: Nav) => unknown): Site {
  const parsed = siteSchema.safeParse({ ...site, nav: update(site.nav) });
  if (!parsed.success) return site;
  const { nav } = parsed.data;
  return JSON.stringify(nav) === JSON.stringify(site.nav) ? site : { ...site, nav };
}

const retarget = (button: Button, id: string | undefined): Button => {
  const rest = { ...button };
  delete rest.targetSectionId;
  return id === undefined ? rest : { ...rest, targetSectionId: id };
};

const editLink = (nav: Nav, index: number, update: (link: Button) => Button) => ({
  ...nav,
  links: nav.links.map((link, position) => (position === index ? update(link) : link)),
});

export const setNav = (site: Site, path: readonly string[], value: unknown) =>
  editNav(site, (nav) => withValue(nav, path, value));

export const addNavLink = (site: Site, text: string) =>
  editNav(site, (nav) =>
    nav.links.length >= LIMITS.navLinks ? nav : { ...nav, links: [...nav.links, { text }] },
  );

export const removeNavLink = (site: Site, index: number) =>
  editNav(site, (nav) => ({
    ...nav,
    links: nav.links.filter((_, position) => position !== index),
  }));

export const moveNavLink = (site: Site, index: number, to: number) =>
  editNav(site, (nav) => {
    const link = nav.links[index];
    if (!link) return nav;
    const target = Math.min(Math.max(to, 0), nav.links.length - 1);
    return { ...nav, links: nav.links.toSpliced(index, 1).toSpliced(target, 0, link) };
  });

export const setNavLinkText = (site: Site, index: number, text: string) =>
  editNav(site, (nav) => editLink(nav, index, (link) => ({ ...link, text })));

export const setNavLinkTarget = (site: Site, index: number, id: string | undefined) =>
  editNav(site, (nav) => editLink(nav, index, (link) => retarget(link, id)));

export const setSocial = (site: Site, network: Network, url: string) =>
  editNav(site, (nav) => {
    const link = { network, url: url.trim() };
    const exists = nav.social.some((entry) => entry.network === network);
    if (link.url === '') return { ...nav, social: nav.social.filter((e) => e.network !== network) };
    if (!exists) return { ...nav, social: [...nav.social, link] };
    return {
      ...nav,
      social: nav.social.map((entry) => (entry.network === network ? link : entry)),
    };
  });

export const setLogoType = (site: Site, type: LogoKind) =>
  editNav(site, ({ logo, ...nav }) => {
    const base = { type, size: logo.size, font: logo.font };
    return { ...nav, logo: type === 'icone' ? { ...base, icon: logo.icon ?? 'onda' } : base };
  });

export const setLogoImage = (site: Site, imageKey: string) =>
  editNav(site, ({ logo, ...nav }) => ({
    ...nav,
    logo: { type: 'imagem', imageKey, size: logo.size, font: logo.font },
  }));

export const setAnnouncementOn = (site: Site, on: boolean, fallbackText: string) =>
  editNav(site, ({ announcement, ...nav }) => ({
    ...nav,
    announcement: {
      ...announcement,
      on,
      text: on && announcement.text === '' ? fallbackText : announcement.text,
    },
  }));

export const clearSocial = (site: Site) => editNav(site, (nav) => ({ ...nav, social: [] }));
