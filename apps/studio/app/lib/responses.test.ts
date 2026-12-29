import { DbError } from '@marea/db';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { answerDbError, parseJson, refuse, type DbErrorMap } from './responses.server.ts';

const MAP: DbErrorMap = {
  NOT_FOUND: [404, 'site.not_found'],
  PUBLISH_DAILY_LIMIT: [429, 'publish.daily_limit', { max: 5 }],
};

afterEach(() => vi.restoreAllMocks());

describe('refuse', () => {
  it('answers the code with params and never lets the answer be stored', async () => {
    const response = refuse(429, 'publish.daily_limit', { max: 5 });
    expect(response.status).toBe(429);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toEqual({ error: 'publish.daily_limit', params: { max: 5 } });
  });

  it('leaves params out when there are none', async () => {
    expect(await refuse(404, 'site.not_found').json()).toEqual({ error: 'site.not_found' });
  });
});

describe('parseJson', () => {
  it('returns undefined on bad input and the value otherwise', () => {
    expect(parseJson('{"a":')).toBeUndefined();
    expect(parseJson('{"a":1}')).toEqual({ a: 1 });
  });
});

describe('answerDbError', () => {
  it('answers a mapped database error with its status, code and params', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const response = answerDbError(new DbError('PUBLISH_DAILY_LIMIT'), MAP, 'publish failed', 's1');
    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({ error: 'publish.daily_limit', params: { max: 5 } });
    expect(log).not.toHaveBeenCalled();
  });

  it('answers 500 for a database error outside the map and logs only its code and the id', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const response = answerDbError(new DbError('CONFLICT'), MAP, 'publish failed', 's1');
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: 'error.unexpected' });
    expect(log).toHaveBeenCalledExactlyOnceWith('publish failed', 'CONFLICT', 's1');
  });

  it('answers 500 for any other error and logs only its class name and the id', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const response = answerDbError(new TypeError('secret detail'), MAP, 'publish failed', 's1');
    expect(response.status).toBe(500);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(log).toHaveBeenCalledExactlyOnceWith('publish failed', 'TypeError', 's1');
  });
});
