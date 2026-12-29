import { DbError } from '@marea/db';
import { failureName } from '@marea/worker-kit';
import { describe, expect, it } from 'vitest';

describe('failureName with the real database error', () => {
  it('names a DbError by its code', () => {
    expect(failureName(new DbError('NOT_FOUND'))).toBe('NOT_FOUND');
  });

  it('names any other error by its class', () => {
    expect(failureName(new RangeError('x'))).toBe('RangeError');
  });
});
