import { LANGUAGES, LIMITS, sourceHashOf, type SourceField } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import {
  batchRequestId,
  charsOf,
  ownKeyStore,
  splitBatches,
  TRANSLATION_CREDITS,
  translateLanguages,
  translationCredits,
  type CreditMeter,
  type ModelCaller,
  type ModelRequest,
  type TranslateOptions,
} from '../src/index.ts';
import { fail, reply } from '../src/testing.ts';

const textsOf = (request: ModelRequest): Record<string, string> => {
  const part = request.contents[0]?.parts.find(
    (entry) => 'text' in entry && entry.text.startsWith('Texts: '),
  );
  return part && 'text' in part
    ? (JSON.parse(part.text.slice('Texts: '.length)) as Record<string, string>)
    : {};
};

const targetOf = (request: ModelRequest) =>
  request.contents[0]?.parts.flatMap((entry) =>
    'text' in entry && entry.text.startsWith('Target language: ') ? [entry.text.slice(17)] : [],
  )[0] ?? '';

const only = (requests: ModelRequest[]) => {
  const first = requests.at(0);
  if (!first) throw new Error('no request');
  return first;
};

const field = (id: string, text: string): SourceField => ({
  id,
  text,
  kind: text.length > LIMITS.text ? 'paragraph' : 'line',
});

const echo = (
  change: (id: string, text: string) => string = (_id, text) =>
    text.length > 1900 ? text : `T:${text}`,
) => {
  const requests: ModelRequest[] = [];
  const call: ModelCaller = (_model, request) => {
    requests.push(request);
    const answer = Object.fromEntries(
      Object.entries(textsOf(request)).map(([id, text]) => [id, change(id, text)]),
    );
    return Promise.resolve(reply(JSON.stringify(answer)));
  };
  return { call, requests };
};

const meter = (budget = Infinity) => {
  const charges: { requestId: string; credits: number }[] = [];
  let left = budget;
  const credits: CreditMeter = {
    afford: (needed) => needed <= left,
    charge: (requestId, spent) => {
      if (spent > left) return Promise.resolve(false);
      left -= spent;
      charges.push({ requestId, credits: spent });
      return Promise.resolve(true);
    },
  };
  return { credits, charges };
};

const options = (
  call: ModelCaller,
  credits: CreditMeter,
  terms: string[] = [],
): TranslateOptions => ({
  main: 'pt-BR',
  terms,
  requestId: 'publishrequest0001',
  call,
  store: ownKeyStore,
  credits,
});

const translateOne = async (
  call: ModelCaller,
  credits: CreditMeter,
  fields: SourceField[],
  terms: string[] = [],
) => (await translateLanguages([{ language: 'en', fields }], options(call, credits, terms)))[0];

const translateTwo = (call: ModelCaller, credits: CreditMeter, first: 'de' | 'en') =>
  translateLanguages(
    [
      { language: first, fields: [field('a', 'Oi')] },
      { language: 'es', fields: [field('a', 'Oi')] },
    ],
    options(call, credits),
  );

const outline = (results: Awaited<ReturnType<typeof translateLanguages>>) =>
  results.map((result) => [result.language, result.error, Object.keys(result.accepted).length]);

const long = (count: number, size: number) =>
  Array.from({ length: count }, (_, index) => field(`f${String(index)}`, 'x'.repeat(size)));

const totalOf = (charges: { credits: number }[]) =>
  charges.reduce((sum, charge) => sum + charge.credits, 0);

describe('translation credits', () => {
  it.each([
    [0, 0],
    [1, 1],
    [1999, 1],
    [2000, 1],
    [2001, 2],
    [4000, 2],
    [4001, 3],
  ])('charges %i characters as %i credits', (chars, credits) => {
    expect(translationCredits(chars)).toBe(credits);
  });

  it('keeps the weights in one config object', () => {
    expect(TRANSLATION_CREDITS.charsPerCredit).toBe(2000);
    expect(TRANSLATION_CREDITS.batchChars % TRANSLATION_CREDITS.charsPerCredit).toBe(0);
  });
});

describe('batches', () => {
  it('keeps every field once, in order, inside the batch size', () => {
    const fields = long(10, 1000);
    const batches = splitBatches(fields);
    expect(batches.flat()).toEqual(fields);
    for (const batch of batches)
      expect(charsOf(batch)).toBeLessThanOrEqual(TRANSLATION_CREDITS.batchChars);
    expect(batches).toHaveLength(2);
  });

  it('never makes one charge above the ledger maximum, even for the largest site', () => {
    const largest = long(1500, 2000);
    for (const batch of splitBatches(largest))
      expect(translationCredits(charsOf(batch))).toBeLessThanOrEqual(100);
  });

  it('puts a field bigger than the batch size alone in a batch', () => {
    expect(splitBatches([field('a', 'x'.repeat(10)), field('b', 'y'.repeat(30))], 20)).toHaveLength(
      2,
    );
    expect(splitBatches([])).toEqual([]);
  });
});

describe('translating languages', () => {
  it('translates every language and charges per language by characters, in deterministic batch ids', async () => {
    const { call } = echo();
    const { credits, charges } = meter();
    const fields = long(5, 2000);

    const results = await translateLanguages(
      [
        { language: 'en', fields },
        { language: 'es', fields },
      ],
      options(call, credits),
    );

    expect(results.map((result) => Object.keys(result.accepted).length)).toEqual([5, 5]);
    expect(results.every((result) => result.error === undefined)).toBe(true);
    expect(results[0]?.accepted.f0).toEqual({
      text: 'x'.repeat(2000),
      sourceHash: sourceHashOf('x'.repeat(2000)),
      status: 'translated',
    });
    const batches = splitBatches(fields);
    const expected = (['en', 'es'] as const).flatMap((language) =>
      batches.map((batch, index) => batchRequestId('publishrequest0001', language, index, batch)),
    );
    expect(charges.map((charge) => charge.requestId).sort((a, b) => a.localeCompare(b))).toEqual(
      expected.toSorted((a, b) => a.localeCompare(b)),
    );
    expect(new Set(expected).size).toBe(4);
    expect(totalOf(charges)).toBe(2 * translationCredits(10_000));
    for (const charge of charges) expect(charge.requestId.length).toBeLessThanOrEqual(64);
  });

  it('charges at least one credit for a tiny language and sends only the given fields', async () => {
    const { call, requests } = echo();
    const { credits, charges } = meter();

    await translateLanguages(
      [{ language: 'de', fields: [field('a', 'Oi')] }],
      options(call, credits),
    );

    expect(charges).toEqual([
      { requestId: batchRequestId('publishrequest0001', 'de', 0, [field('a', 'Oi')]), credits: 1 },
    ]);
    expect(Object.keys(textsOf(only(requests)))).toEqual(['a']);
  });

  it('ties the request id to the content of the batch', () => {
    const first = batchRequestId('publishrequest0001', 'en', 0, [field('a', 'Oi')]);
    expect(batchRequestId('publishrequest0001', 'en', 0, [field('a', 'Oi')])).toBe(first);
    expect(batchRequestId('publishrequest0001', 'en', 0, [field('a', 'Olá')])).not.toBe(first);
    expect(batchRequestId('publishrequest0001', 'en', 0, [field('b', 'Oi')])).not.toBe(first);
    expect(first.length).toBeLessThanOrEqual(64);
  });

  it('checks the credits of a batch by what it adds, not by its full size', async () => {
    const { call } = echo();
    const { credits, charges } = meter(4);

    const fields = [1000, 1000, 1000, 1001, 2000, 2].map((size, index) =>
      field(`f${String(index)}`, 'x'.repeat(size)),
    );
    expect(splitBatches(fields)).toHaveLength(2);

    const result = await translateOne(call, credits, fields);

    expect(Object.keys(result?.accepted ?? {})).toHaveLength(6);
    expect(totalOf(charges)).toBe(translationCredits(6003));
  });

  it('stops asking the model when the calls of one publish are used up', async () => {
    const { call, requests } = echo();
    const { credits } = meter();

    const results = await translateLanguages(
      [
        { language: 'en', fields: long(5, 2000) },
        { language: 'es', fields: long(5, 2000) },
      ],
      { ...options(call, credits), maxCalls: 3 },
    );

    expect(requests).toHaveLength(3);
    expect(results.map((result) => result.error)).toContain('translation.batch_limit');
    expect(results.reduce((sum, result) => sum + Object.keys(result.accepted).length, 0)).toBe(8);
  });

  it('counts every model attempt of the fallback chain against the calls', async () => {
    const calls: number[] = [];
    const counting: ModelCaller = () => {
      calls.push(1);
      return Promise.resolve(fail('unavailable'));
    };

    const [result] = await translateLanguages([{ language: 'en', fields: [field('a', 'Oi')] }], {
      ...options(counting, meter().credits),
      maxCalls: 2,
    });

    expect(calls).toHaveLength(2);
    expect(result?.error).toBe('translation.batch_limit');
  });

  it('asks for a JSON answer and tells the model what to keep', async () => {
    const { call, requests } = echo();

    await translateLanguages(
      [{ language: 'fr', fields: [field('a', 'Oi')] }],
      options(call, meter().credits, ['Marea']),
    );

    const request = only(requests);
    expect(request.json).toBe(true);
    expect(request.tools).toEqual([]);
    expect(request.system).toContain('placeholders');
    expect(request.system).toContain('brand names');
    expect(request.system).toContain('web addresses, e-mail addresses or phone numbers');
    expect(request.system).toContain('JSON');
    expect(JSON.stringify(request.contents)).toContain('Terms that stay unchanged: [\\"Marea\\"]');
    expect(targetOf(request)).toBe('French');
  });

  it('keeps the work done and leaves the rest pending when the credits run out midway', async () => {
    const { call } = echo();
    const { credits, charges } = meter(3);

    const [result] = await translateLanguages(
      [{ language: 'en', fields: long(5, 2000) }],
      options(call, credits),
    );

    expect(Object.keys(result?.accepted ?? {})).toEqual(['f0', 'f1', 'f2']);
    expect(result?.error).toBe('ai.quota_reached');
    expect(totalOf(charges)).toBe(3);
  });

  it('discards a batch whose charge is refused', async () => {
    const { call } = echo();
    const credits: CreditMeter = { afford: () => true, charge: () => Promise.resolve(false) };

    const [result] = await translateLanguages(
      [{ language: 'en', fields: long(3, 2000) }],
      options(call, credits),
    );

    expect(result?.accepted).toEqual({});
    expect(result?.error).toBe('ai.quota_reached');
  });

  it('charges nothing when no model answers', async () => {
    const call: ModelCaller = () => Promise.resolve(fail('quota_daily'));
    const { credits, charges } = meter();

    const result = await translateOne(call, credits, [field('a', 'Oi')]);

    expect(result).toMatchObject({ accepted: {}, error: 'ai.exhausted' });
    expect(charges).toEqual([]);
  });

  it('keeps a language going when another one fails', async () => {
    const good = echo();
    const call: ModelCaller = (model, request, signal) =>
      targetOf(request) === 'German'
        ? Promise.resolve(fail('blocked'))
        : good.call(model, request, signal);
    const { credits } = meter();

    const results = await translateTwo(call, credits, 'de');

    expect(outline(results)).toEqual([
      ['de', 'ai.blocked', 0],
      ['es', undefined, 1],
    ]);
  });

  it('keeps only the valid fields of an answer and charges only for them', async () => {
    const { call } = echo((id, text) => (id === 'bad' ? '<script>x</script>' : `T:${text}`));
    const { credits, charges } = meter();
    const fields = [field('ok', 'x'.repeat(1500)), field('bad', 'y'.repeat(1500))];

    const [result] = await translateLanguages([{ language: 'en', fields }], options(call, credits));

    expect(Object.keys(result?.accepted ?? {})).toEqual(['ok']);
    expect(result?.error).toBe('translation.output_invalid');
    expect(totalOf(charges)).toBe(translationCredits(3000));
  });

  it.each([
    ['not JSON', () => reply('Sure, here it is')],
    ['extra keys', () => reply(JSON.stringify({ a: 'x', intruder: 'y' }))],
  ])('stays pending and charges nothing for an answer with %s', async (_name, answer) => {
    const call: ModelCaller = () => Promise.resolve(answer());
    const { credits, charges } = meter();

    const result = await translateOne(call, credits, [field('a', 'Oi')]);

    expect(result).toMatchObject({ accepted: {}, error: 'translation.output_invalid' });
    expect(charges).toEqual([]);
  });

  it('refuses a lost placeholder, a lost glossary term and an over long text', async () => {
    const fields = [field('p', 'Oi {name}'), field('t', 'Marea'), field('l', 'Texto')];
    const answer = JSON.stringify({ p: 'Hi', t: 'Sea', l: 'a'.repeat(2001) });
    const call: ModelCaller = () => Promise.resolve(reply(answer));
    const { credits, charges } = meter();

    const result = await translateOne(call, credits, fields, ['Marea']);

    expect(result?.accepted).toEqual({});
    expect(charges).toEqual([]);
  });

  it('reports an unexpected failure of the charge without losing the other languages', async () => {
    const { call } = echo();
    const credits: CreditMeter = {
      afford: () => true,
      charge: (requestId) =>
        requestId.includes('-en-0-') ? Promise.reject(new Error('db down')) : Promise.resolve(true),
    };

    const results = await translateTwo(call, credits, 'en');

    expect(outline(results)).toEqual([
      ['en', 'error.unexpected', 0],
      ['es', undefined, 1],
    ]);
  });

  it('uses the same batch ids when the same publish runs again', async () => {
    const run = async () => {
      const { call } = echo();
      const { credits, charges } = meter();
      await translateLanguages([{ language: 'en', fields: long(5, 2000) }], options(call, credits));
      return charges;
    };

    expect(await run()).toEqual(await run());
  });
});

describe('a schema the models refuse', () => {
  const refusing = () => {
    const good = echo();
    const refused: ModelRequest[] = [];
    const call: ModelCaller = (model, request, signal) => {
      if (request.relaxed === true) return good.call(model, request, signal);
      refused.push(request);
      return Promise.resolve(fail('bad_request'));
    };
    return { call, refused, answered: good.requests };
  };

  it('is sent once in a publish and dropped for every later batch', async () => {
    const { call, refused, answered } = refusing();
    const { credits, charges } = meter();

    const [result] = await translateLanguages([{ language: 'en', fields: long(9, 2000) }], {
      ...options(call, credits),
      maxCalls: 4,
    });

    expect(result?.error).toBeUndefined();
    expect(Object.keys(result?.accepted ?? {})).toHaveLength(9);
    expect([refused.length, answered.length]).toEqual([1, 3]);
    expect(totalOf(charges)).toBe(translationCredits(18_000));
  });

  it('is sent again in the next publish', async () => {
    const { call, refused } = refusing();
    const job = { language: 'en' as const, fields: [field('a', 'Oi')] };

    await translateLanguages([job], options(call, meter().credits));
    await translateLanguages([job], options(call, meter().credits));

    expect(refused).toHaveLength(2);
  });

  it('never passes the calls of one publish, even with every language at once', async () => {
    const { call, refused, answered } = refusing();
    const { credits, charges } = meter();
    const jobs = LANGUAGES.filter((language) => language !== 'pt-BR').map((language) => ({
      language,
      fields: long(4, 2000),
    }));

    const results = await translateLanguages(jobs, options(call, credits));

    expect(jobs).toHaveLength(11);
    expect(refused).toHaveLength(11);
    expect(refused.length + answered.length).toBe(TRANSLATION_CREDITS.maxCalls);
    expect(charges).toHaveLength(answered.length);
    expect(results.filter((result) => result.error === undefined)).toHaveLength(8);
    expect(new Set(results.map((result) => result.error))).toEqual(
      new Set([undefined, 'translation.batch_limit']),
    );
  });
});
