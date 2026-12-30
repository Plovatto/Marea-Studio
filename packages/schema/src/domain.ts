import { addressOf, isPlatformHost } from './address.ts';

export const DOMAIN_STATES = ['pending', 'active', 'error'] as const;

export type DomainState = (typeof DOMAIN_STATES)[number];

export const DOMAIN_REASONS = ['dns', 'ssl', 'provider'] as const;

export type DomainReason = (typeof DOMAIN_REASONS)[number];

export const DOMAIN_LIMITS = { total: 100, perSite: 3, hostnameMax: 236, dailyAdds: 20 } as const;

export const DOMAIN_CNAME_TARGET = addressOf('sites');

export const DOMAIN_CHALLENGE_LABEL = '_marea-challenge';

export const challengeNameOf = (hostname: string) => `${DOMAIN_CHALLENGE_LABEL}.${hostname}`;

const NEXT: Readonly<Record<DomainState, readonly DomainState[]>> = {
  pending: ['active', 'error'],
  active: ['error'],
  error: ['pending', 'active'],
};

export const canMoveDomain = (from: DomainState, to: DomainState) =>
  from === to || NEXT[from].includes(to);

export const domainSourceStates = (to: DomainState) =>
  DOMAIN_STATES.filter((from) => canMoveDomain(from, to));

const LABEL = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;
const TLD = /^([a-z]{2,63}|xn--[a-z0-9-]{1,59})$/;
const NON_PUBLIC_TLDS = new Set([
  'arpa',
  'corp',
  'example',
  'home',
  'internal',
  'invalid',
  'lan',
  'local',
  'localhost',
  'onion',
  'test',
]);

const ASCII_NAME = /^[a-z0-9.-]$/;

function hasForbidden(text: string) {
  for (let index = 0; index < text.length; index += 1) {
    if (text.charCodeAt(index) < 128 && !ASCII_NAME.test(text.charAt(index))) return true;
  }
  return false;
}

const labelAllowed = (label: string) =>
  LABEL.test(label) && (label.slice(2, 4) !== '--' || label.startsWith('xn--'));

export function parseCustomHostname(raw: string): string | undefined {
  const typed = raw.trim().toLowerCase();
  const name = typed.endsWith('.') ? typed.slice(0, -1) : typed;
  if (name === '' || name.length > DOMAIN_LIMITS.hostnameMax * 2 || hasForbidden(name)) {
    return undefined;
  }
  const url = URL.canParse(`https://${name}`) ? new URL(`https://${name}`) : undefined;
  if (url?.username !== '' || url.port !== '' || url.pathname !== '/') return undefined;
  const hostname = url.hostname.endsWith('.') ? url.hostname.slice(0, -1) : url.hostname;
  if (hostname.length > DOMAIN_LIMITS.hostnameMax) return undefined;
  const labels = hostname.split('.');
  const tld = labels.at(-1) ?? '';
  const valid =
    labels.length >= 2 &&
    labels.every(labelAllowed) &&
    TLD.test(tld) &&
    !NON_PUBLIC_TLDS.has(tld) &&
    !isPlatformHost(hostname);
  return valid ? hostname : undefined;
}
