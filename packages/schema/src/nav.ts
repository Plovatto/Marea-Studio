import { z } from 'zod';
import { button } from './button.ts';
import {
  LINK_STYLES,
  LOGO_FONTS,
  LOGO_ICONS,
  LOGO_TYPES,
  MOBILE_MENUS,
  NAV_LAYOUTS,
  NAV_STYLES,
  SIZES,
  SOCIAL_HOSTS,
} from './enums.ts';
import { color, hasUniqueValues, imageKey, line } from './fields.ts';
import { LIMITS } from './limits.ts';
import { parseUrl } from './parse-url.ts';

type Network = keyof typeof SOCIAL_HOSTS;

const NETWORKS = Object.keys(SOCIAL_HOSTS) as Network[];

function isProfileUrl(network: Network, value: string) {
  const url = parseUrl(value);
  if (url?.protocol !== 'https:' || url.username !== '' || url.password !== '') return false;
  const hosts: readonly string[] = SOCIAL_HOSTS[network];
  return url.port === '' && hosts.includes(url.hostname);
}

const socialLink = z
  .strictObject({ network: z.enum(NETWORKS), url: line(1, LIMITS.url) })
  .refine((link) => isProfileUrl(link.network, link.url), {
    path: ['url'],
    error: 'must be an https address of the network',
  });

const logo = z
  .strictObject({
    type: z.enum(LOGO_TYPES),
    icon: z.enum(LOGO_ICONS).optional(),
    imageKey: imageKey.optional(),
    size: z.enum(SIZES),
    font: z.enum(LOGO_FONTS),
  })
  .refine((value) => (value.type === 'icone') === (value.icon !== undefined), {
    path: ['icon'],
    error: 'is required for an icon logo and not allowed otherwise',
  })
  .refine((value) => (value.type === 'imagem') === (value.imageKey !== undefined), {
    path: ['imageKey'],
    error: 'is required for an image logo and not allowed otherwise',
  });

const announcement = z
  .strictObject({
    on: z.boolean(),
    text: line(0, LIMITS.announcement),
    color,
    closable: z.boolean(),
    marquee: z.boolean(),
  })
  .refine((value) => !value.on || value.text !== '', {
    path: ['text'],
    error: 'is required when the announcement is on',
  });

export const nav = z.strictObject({
  brand: line(1, LIMITS.brand),
  button,
  links: z.array(button).max(LIMITS.navLinks),
  layout: z.enum(NAV_LAYOUTS),
  style: z.enum(NAV_STYLES),
  size: z.enum(SIZES),
  linkStyle: z.enum(LINK_STYLES),
  mobile: z.enum(MOBILE_MENUS),
  showButton: z.boolean(),
  sticky: z.boolean(),
  hideOnScroll: z.boolean(),
  social: z
    .array(socialLink)
    .max(LIMITS.socialLinks)
    .refine((links) => hasUniqueValues(links.map((link) => link.network)), 'repeats a network'),
  logo,
  announcement,
});
