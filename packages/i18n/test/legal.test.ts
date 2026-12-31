import { LIMITS } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { legal, visitorData } from '../src';

const CONTACT_EMAIL = 'marea-studio@plovatto.dev';
const LOCALES = Object.keys(legal.messages) as (keyof typeof legal.messages)[];

describe('legal texts', () => {
  it.each(LOCALES)('states in %s the same retention periods the jobs apply', (locale) => {
    const text = legal.messages[locale].privacy4Body;

    expect(text).toContain(String(LIMITS.contactRetentionDays));
    expect(text).toContain(String(LIMITS.bookingRetentionDays));
    expect(text).toContain(String(LIMITS.statisticsRetentionDays));
  });

  it.each(LOCALES)('states in %s the retention periods on the visitor data page', (locale) => {
    expect(visitorData.messages[locale].retention).toContain('{statistics}');
    expect(visitorData.messages[locale].retention).toContain('{messages}');
    expect(visitorData.messages[locale].retention).toContain('{bookings}');
  });

  it.each(LOCALES)('names the free Gemini use of data in %s', (locale) => {
    expect(legal.messages[locale].privacy5Body).toContain('Gemini');
    expect(legal.messages[locale].terms4Body).toContain('Gemini');
  });

  it.each(LOCALES)('does not claim approval in %s', (locale) => {
    for (const text of Object.values(legal.messages[locale])) {
      expect(text).not.toMatch(/approved|aprovad|draft|rascunho/iu);
    }
  });

  it.each(LOCALES)('leaves no placeholder in %s', (locale) => {
    const marked = Object.entries(legal.messages[locale])
      .filter(([, text]) => /[[\]]/u.test(text))
      .map(([key]) => key);

    expect(marked).toEqual([]);
  });

  it.each(LOCALES)('gives the contact e-mail in %s', (locale) => {
    expect(legal.messages[locale].contactBody).toContain(CONTACT_EMAIL);
  });

  it.each(LOCALES)('states the minimum age and the guardian rule in %s', (locale) => {
    for (const text of [legal.messages[locale].terms1Body, legal.messages[locale].privacy1Body]) {
      expect(text).toContain('13');
      expect(text).toContain('18');
    }
  });

  it.each(LOCALES)('lists every cookie the studio sets in %s', (locale) => {
    for (const name of ['session', 'locale', 'theme', 'next', 'code', 'state', 'oauth_state']) {
      expect(legal.messages[locale].privacy6Body).toContain(`__Host-marea.${name}`);
    }
  });

  it.each(LOCALES)('asks for no tax id or address in %s', (locale) => {
    for (const text of Object.values(legal.messages[locale])) {
      expect(text).not.toMatch(/CPF|CNPJ/u);
    }
  });
});
