import { describe, expect, it } from 'vitest';
import {
  canMoveDomain,
  DOMAIN_CHALLENGE_LABEL,
  DOMAIN_CNAME_TARGET,
  DOMAIN_LIMITS,
  DOMAIN_STATES,
  domainSourceStates,
  parseCustomHostname,
} from '../src/domain.ts';
import { isReservedSlug } from '../src/index.ts';

describe('custom hostname', () => {
  it.each([
    ['www.minhaloja.com.br', 'www.minhaloja.com.br'],
    ['  Loja.Example.COM  ', 'loja.example.com'],
    ['loja.example.com.', 'loja.example.com'],
    ['bücher.de', 'xn--bcher-kva.de'],
    ['xn--bcher-kva.de', 'xn--bcher-kva.de'],
    ['a-b.co', 'a-b.co'],
    ['my.site.plovatto.dev.example.org', 'my.site.plovatto.dev.example.org'],
  ])('accepts %j as %j', (typed, hostname) => {
    expect(parseCustomHostname(typed)).toBe(hostname);
  });

  it.each([
    '',
    '   ',
    'localhost',
    'example',
    'loja.local',
    'loja.internal',
    'loja.test',
    'loja.invalid',
    'loja.onion',
    '127.0.0.1',
    ['203', '0', '113', '7'].join('.'),
    '0x7f.1',
    '999',
    '[::1]',
    '::1',
    '*.example.com',
    '*',
    'loja.example.com:8080',
    'user@loja.example.com',
    'https://loja.example.com',
    'loja.example.com/path',
    'loja.example.com?x=1',
    'loja.example.com#x',
    'lo ja.example.com',
    'lo\tja.example.com',
    'loja..example.com',
    '.example.com',
    '-loja.example.com',
    'loja-.example.com',
    'lo_ja.example.com',
    'lo%6Aa.example.com',
    'ab--cd.example.com',
    `${'a'.repeat(64)}.example.com`,
    `${Array.from({ length: 30 }, () => 'abcdefghi').join('.')}.com`,
    'loja.c',
    'loja.c0m',
    'plovatto.dev',
    'loja.plovatto.dev',
    'sites.plovatto.dev',
    'a.b.plovatto.dev',
    'LOJA.PLOVATTO.DEV',
    'loja.plovatto.dev.',
  ])('rejects %j', (typed) => {
    expect(parseCustomHostname(typed)).toBeUndefined();
  });

  it('keeps a hostname that only ends like the platform domain', () => {
    expect(parseCustomHostname('notplovatto.dev')).toBe('notplovatto.dev');
  });

  it('keeps the challenge name under the 253 characters of a DNS name', () => {
    const labels = (last: number) =>
      [63, 63, 63, last].map((length) => 'a'.repeat(length)).join('.');
    const fits = `${labels(40)}.com`;
    const over = `${labels(41)}.com`;

    expect(fits).toHaveLength(DOMAIN_LIMITS.hostnameMax);
    expect(parseCustomHostname(fits)).toBe(fits);
    expect(parseCustomHostname(over)).toBeUndefined();
    expect(`${DOMAIN_CHALLENGE_LABEL}.${fits}`.length).toBeLessThanOrEqual(253);
  });

  it('is idempotent on an accepted hostname', () => {
    const once = parseCustomHostname('Bücher.DE') ?? '';

    expect(parseCustomHostname(once)).toBe(once);
  });

  it('points the DNS record to a reserved platform address', () => {
    expect(DOMAIN_CNAME_TARGET).toBe('sites.plovatto.dev');
    expect(isReservedSlug('sites')).toBe(true);
  });

  it('allows 100 domains in the product and a few per site', () => {
    expect(DOMAIN_LIMITS.total).toBe(100);
    expect(DOMAIN_LIMITS.perSite).toBeLessThanOrEqual(DOMAIN_LIMITS.total);
  });
});

describe('domain state machine', () => {
  const allowed: [string, string][] = [
    ['pending', 'active'],
    ['pending', 'error'],
    ['active', 'error'],
    ['error', 'pending'],
    ['error', 'active'],
  ];

  it.each(allowed)('allows %s to %s', (from, to) => {
    expect(canMoveDomain(from as 'pending', to as 'active')).toBe(true);
  });

  it('refuses every other move between different states', () => {
    const refused = DOMAIN_STATES.flatMap((from) =>
      DOMAIN_STATES.filter((to) => to !== from && !canMoveDomain(from, to)).map(
        (to) => `${from}>${to}`,
      ),
    );

    expect(refused).toEqual(['active>pending']);
  });

  it('lists the source states of a target, always including the target', () => {
    expect(domainSourceStates('active')).toEqual(['pending', 'active', 'error']);
    expect(domainSourceStates('pending')).toEqual(['pending', 'error']);
    expect(domainSourceStates('error')).toEqual(['pending', 'active', 'error']);
  });
});
