import { translationCredits } from '@marea/ai/browser';
import { describe, expect, it } from 'vitest';
import {
  baseSite,
  entryFor,
  fullEntries,
  sourceFields,
  translating,
} from '../translation/translation-fixture.ts';
import { estimateTranslation, fieldRows, languageProgress, totalOf } from './translation-model.ts';

const TITLE = 'meta.title';
const title = () => sourceFields().find((field) => field.id === TITLE)?.text ?? '';

describe('estimateTranslation', () => {
  it('is empty while the app is off', () => {
    expect(estimateTranslation(baseSite)).toEqual([]);
  });

  it('counts every text of a language that has nothing yet, with the credit rule', () => {
    const chars = sourceFields().reduce((total, field) => total + field.text.length, 0);

    expect(estimateTranslation(translating(['en', 'es']))).toEqual([
      { language: 'en', chars, credits: translationCredits(chars), blocked: false },
      { language: 'es', chars, credits: translationCredits(chars), blocked: false },
    ]);
    expect(totalOf(estimateTranslation(translating(['en', 'es'])))).toEqual({
      chars: chars * 2,
      credits: translationCredits(chars) * 2,
    });
  });

  it('is zero when nothing changed since the last translation', () => {
    const site = translating(['en'], { en: fullEntries('EN') });

    expect(estimateTranslation(site)).toEqual([
      { language: 'en', chars: 0, credits: 0, blocked: false },
    ]);
    expect(totalOf(estimateTranslation(site))).toEqual({ chars: 0, credits: 0 });
  });

  it('counts only the machine translated text whose source changed, not human texts', () => {
    const entries = fullEntries('EN');
    const stale = { ...entries, [TITLE]: entryFor('Texto antigo', 'Old text', 'manual') };
    const machine = { ...entries, [TITLE]: entryFor('Texto antigo', 'Old text') };

    expect(estimateTranslation(translating(['en'], { en: stale }))[0]?.chars).toBe(0);
    expect(estimateTranslation(translating(['en'], { en: machine }))[0]).toEqual({
      language: 'en',
      chars: title().length,
      credits: 1,
      blocked: false,
    });
  });

  it('charges at least one credit for any text and rounds up per 2,000 characters', () => {
    expect(translationCredits(1)).toBe(1);
    expect(translationCredits(2000)).toBe(1);
    expect(translationCredits(2001)).toBe(2);
    expect(translationCredits(0)).toBe(0);
  });
});

describe('estimate for a language the server will not send', () => {
  it('is zero and blocked when the translations would not fit the site', () => {
    const big = Object.fromEntries(
      Array.from({ length: 90 }, (_unused, index) => [
        `junk.${String(index)}`,
        entryFor('x', 'a'.repeat(2000)),
      ]),
    );
    const site = { ...translating(['en', 'es']), translations: { es: big } };

    const estimates = estimateTranslation(site);

    expect(estimates.map((estimate) => estimate.blocked)).toEqual([true, true]);
    expect(totalOf(estimates)).toEqual({ chars: 0, credits: 0 });
  });
});

describe('languageProgress and fieldRows', () => {
  it('reports done, total and the texts waiting for a review', () => {
    const fields = sourceFields();
    const entries = {
      ...fullEntries('EN'),
      [TITLE]: entryFor('Texto antigo', 'Old text', 'manual'),
    };
    const [progress] = languageProgress(translating(['en'], { en: entries }));

    expect(progress).toEqual({
      language: 'en',
      done: fields.length - 1,
      total: fields.length,
      stale: 1,
    });
  });

  it('counts a text stored as stale even when its source did not change', () => {
    const entries = { ...fullEntries('EN'), [TITLE]: entryFor(title(), 'Shop', 'stale') };
    const [progress] = languageProgress(translating(['en'], { en: entries }));

    expect(progress).toMatchObject({ stale: 1, done: sourceFields().length - 1 });
  });

  it('classifies each text', () => {
    const [first, second, third, fourth] = sourceFields().filter((field) => field.id !== TITLE);
    if (!first || !second || !third || !fourth) throw new Error('fixture');
    const entries = {
      [TITLE]: entryFor(title(), 'Shop', 'manual'),
      [first.id]: entryFor(first.text, 'T'),
      [second.id]: entryFor('older', 'R', 'reviewed'),
      [third.id]: entryFor('older', 'M', 'manual'),
      [fourth.id]: entryFor(fourth.text, 'S', 'stale'),
    };
    const rows = fieldRows(translating(['en'], { en: entries }), 'en');
    const stateOf = (id: string) => rows.find((row) => row.id === id)?.state;

    expect(stateOf(TITLE)).toBe('manual');
    expect(stateOf(first.id)).toBe('translated');
    expect(stateOf(second.id)).toBe('stale');
    expect(stateOf(third.id)).toBe('stale');
    expect(stateOf(fourth.id)).toBe('stale');
    expect(rows.filter((row) => row.state === 'pending')).toHaveLength(rows.length - 5);
  });

  it('treats a machine text of an older source as pending, because it will be sent again', () => {
    const entries = { [TITLE]: entryFor('older', 'Old') };
    const row = fieldRows(translating(['en'], { en: entries }), 'en').find(
      (item) => item.id === TITLE,
    );

    expect(row?.state).toBe('pending');
  });
});
