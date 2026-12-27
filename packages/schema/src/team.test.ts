import { describe, expect, it } from 'vitest';
import { hasWebAddress } from './team.ts';

describe('hasWebAddress', () => {
  it.each([
    'Bank alert: confirm at evil.example',
    'evil.example',
    'visit www.evil.com now',
    'https://evil.example/login',
    'sftp://host',
    'support@evil.example',
    'cafe.bistro',
    'Café.Bar',
    '日本.com',
  ])('detects a web address or e-mail in %s', (text) => {
    expect(hasWebAddress(text)).toBe(true);
  });

  it.each([
    'Ana Studio',
    'Padaria da Ana',
    "Ana's Bakery & Café",
    'Plan v2.0',
    'Mr. Smith',
    'Wait... what',
    '3.5 stars',
    'Olá 🌊',
    '',
  ])('accepts the plain name %s', (text) => {
    expect(hasWebAddress(text)).toBe(false);
  });
});
