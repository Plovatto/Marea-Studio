import { describe, expect, it } from 'vitest';
import { codeFor, failure } from '../src/failure.ts';

describe('failure', () => {
  it('answers with the code and its params only', () => {
    const answer = failure(429, { error: 'request.rate_limited', params: { minutes: 1 } });

    expect(answer.init?.status).toBe(429);
    expect(answer.data).toEqual({ error: 'request.rate_limited', params: { minutes: 1 } });
  });

  it.each([
    [[{ path: ['email'] }], 'email.invalid'],
    [[{ path: ['intent'] }], 'request.invalid'],
    [[{ path: [] }], 'request.invalid'],
    [[], 'request.invalid'],
  ])('maps the validation issues %o to %s', (issues, code) => {
    expect(codeFor(issues, { email: 'email.invalid' })).toBe(code);
  });
});
