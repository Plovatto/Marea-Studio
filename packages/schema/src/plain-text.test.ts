import { describe, expect, it } from 'vitest';
import { plainText } from './fields.ts';

describe('plainText', () => {
  it('turns line breaks into spaces for single-line fields', () => {
    expect(plainText('a\nb\r\nc\rd', false)).toBe('a b c d');
  });

  it('keeps line breaks for multi-line fields, unified to a line feed', () => {
    expect(plainText('a\r\nb\rc\nd', true)).toBe('a\nb\nc\nd');
  });

  it('turns tabs into spaces and drops other control characters', () => {
    expect(plainText('a\tb\u0000c\u0007d', false)).toBe('a bcd');
    expect(plainText('a\tb\u0000c', true)).toBe('a bc');
  });

  it('drops line and paragraph separators', () => {
    expect(plainText('a\u2028b\u2029c', true)).toBe('abc');
  });

  it('leaves emoji, accents and markup characters untouched as text', () => {
    expect(plainText('Olá 🌊 <b>x</b>', false)).toBe('Olá 🌊 <b>x</b>');
  });
});
