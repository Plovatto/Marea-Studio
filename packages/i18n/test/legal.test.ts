import { LIMITS } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { legal, visitorData } from '../src';
import { CONTACT_PENDING_MARK, PENDING_LEGAL_KEY } from '../src/legal-status.ts';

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

  it.each(LOCALES)('leaves no marker in %s except the contact e-mail', (locale) => {
    const marked = Object.entries(legal.messages[locale])
      .filter(([key, text]) => key !== PENDING_LEGAL_KEY && text.includes(CONTACT_PENDING_MARK))
      .map(([key]) => key);

    expect(marked).toEqual([]);
  });

  it('has the contact e-mail filled in every locale (fails until the owner sets it, which blocks the merge)', () => {
    const pending = LOCALES.filter((locale) =>
      legal.messages[locale][PENDING_LEGAL_KEY].includes(CONTACT_PENDING_MARK),
    );

    expect(pending).toEqual([]);
  });
});
