import { describe, expect, it } from 'vitest';
import { hasWebAddress, visibleText } from './team.ts';

describe('visibleText', () => {
  it.each(['\u200B', '\uFE0F', '\u034F', '\u2060\u200D'])(
    'drops invisible characters in %s',
    (text) => {
      expect(visibleText(text).trim()).toBe('');
    },
  );

  it('keeps visible text and folds compatibility forms', () => {
    expect(visibleText('A\u200Bna \uFF21')).toBe('Ana A');
  });
});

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
    'evil\uFF0Eexample',
    'evil\u3002example',
    'evil\uFF61example',
    'evil\u2024example',
    'evil\uFE52example',
    'evil\u200B.example',
    'evil.\uFE0Fexample',
    'evil.\u034Fexample',
    'evil.\u180Bexample',
    'evil.\u{E0100}example',
    'evil.\u00ADexample',
    'evil\u2060.\u200Dexample',
    'cafe\u0301.example',
    'e\u0301vil.example',
    'portal.भारत',
    'pay.\u0939\u093F\u0928\u094D\u0926\u0940',
    '192.168.0.1/login',
    'visit 10.0.0.1 now',
    '\uFF45vil.example',
  ])('detects a web address or e-mail in %s', (text) => {
    expect(hasWebAddress(text)).toBe(true);
  });

  it.each([
    'Ana Studio',
    'Padaria da Ana',
    "Ana's Bakery & Café",
    'Plan v2.0',
    'Mr. Smith',
    'Dr. Silva',
    'Studio 3.5',
    'Studio 3.5.2',
    'Loja 2026. Nova',
    'Wait... what',
    '3.5 stars',
    'Olá 🌊',
    '',
  ])('accepts the plain name %s', (text) => {
    expect(hasWebAddress(text)).toBe(false);
  });
});
