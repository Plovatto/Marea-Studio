import { expect, it } from 'vitest';
import { ERROR_CODES } from '../src';

export const messagesOf = (
  catalog: { messages: Partial<Record<string, Record<string, string>>> },
  locale: string,
) => catalog.messages[locale] ?? {};

export const knownErrorCodes = (codes: readonly string[]) => {
  it.each(codes)('treats %s as a known error code', (code) => {
    expect(ERROR_CODES).toContain(code);
  });
};
