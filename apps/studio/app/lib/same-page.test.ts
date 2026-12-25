import type { ShouldRevalidateFunctionArgs } from 'react-router';
import { describe, expect, it } from 'vitest';
import { keepOnSamePage } from './same-page.ts';

const decide = (
  from: string,
  to: string,
  extra: Partial<ShouldRevalidateFunctionArgs> = {},
): unknown =>
  keepOnSamePage({
    currentUrl: new URL(from, 'https://studio.test'),
    nextUrl: new URL(to, 'https://studio.test'),
    currentParams: {},
    nextParams: {},
    defaultShouldRevalidate: true,
    ...extra,
  });

describe('keepOnSamePage', () => {
  it('does not reload the data when only the hash changes or the same page is visited again', () => {
    expect(decide('/editar/a', '/editar/a#sheet')).toBe(false);
    expect(decide('/editar/a#sheet', '/editar/a')).toBe(false);
    expect(decide('/editar/a', '/editar/a')).toBe(false);
    expect(decide('/editar/a?x=1', '/editar/a?x=1#sheet')).toBe(false);
  });

  it('keeps the default for another page, another query and every form submission', () => {
    expect(decide('/editar/a', '/editar/b')).toBe(true);
    expect(decide('/editar/a', '/editar/a?x=1')).toBe(true);
    expect(decide('/editar/a', '/editar/a', { formMethod: 'POST' })).toBe(true);
    expect(decide('/editar/a', '/editar/b', { defaultShouldRevalidate: false })).toBe(false);
  });
});
