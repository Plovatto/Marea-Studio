import { afterEach, describe, expect, it, vi } from 'vitest';
import { failureName, logFailure } from '../src/log-failure.ts';

class DbError extends Error {
  readonly code: string;
  constructor(code: string) {
    super(`row ${code} for ana@example.com`);
    this.name = 'DbError';
    this.code = code;
  }
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('failureName', () => {
  it('names the class of an error', () => {
    expect(failureName(new TypeError('secret text'))).toBe('TypeError');
  });

  it('names a database error by its code', () => {
    expect(failureName(new DbError('NOT_FOUND'))).toBe('NOT_FOUND');
  });

  it('ignores a code on an error that is not a database error', () => {
    expect(failureName(Object.assign(new Error('x'), { code: 'E_CODE' }))).toBe('Error');
  });

  it.each([['text'], [undefined], [null], [{ name: 'DbError', code: 'X' }]])(
    'answers unknown for %o',
    (value) => {
      expect(failureName(value)).toBe('unknown');
    },
  );
});

describe('logFailure', () => {
  it('logs the sentence, the error name and the ids, never the message', () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    logFailure('publish failed', new DbError('REV_CONFLICT'), 'site-1', 'user-2');

    expect(logged).toHaveBeenCalledExactlyOnceWith(
      'publish failed',
      'REV_CONFLICT',
      'site-1',
      'user-2',
    );
    expect(JSON.stringify(logged.mock.calls)).not.toContain('ana@example.com');
  });

  it('logs only the sentence and the name when there is no id', () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    logFailure('image serving failed', new Error('boom'));

    expect(logged).toHaveBeenCalledExactlyOnceWith('image serving failed', 'Error');
  });
});
