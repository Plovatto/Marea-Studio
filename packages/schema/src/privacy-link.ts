import { parseUrl } from './parse-url.ts';

const FORBIDDEN_IN_URL = /[\p{C}\s"'<>\\`]/u;

export function isPrivacyUrl(value: string): boolean {
  if (value === '') return true;
  if (!value.startsWith('https://') || FORBIDDEN_IN_URL.test(value)) return false;
  const url = parseUrl(value);
  return (
    url?.protocol === 'https:' &&
    url.username === '' &&
    url.password === '' &&
    url.hostname.includes('.')
  );
}

export const privacyLinkOf = (config: { privacyUrl: string }): string | undefined =>
  config.privacyUrl !== '' && isPrivacyUrl(config.privacyUrl) ? config.privacyUrl : undefined;
