import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { open } from './render-editor.tsx';

afterEach(cleanup);

describe('AI meter', () => {
  it('shows what was used of the daily quota in the interface language', () => {
    open({ aiUsage: { used: 18, quota: 30 } });

    expect(screen.getByText('IA de hoje: 18 de 30')).toBeTruthy();
  });

  it('follows the interface language', () => {
    open({ locale: 'en', aiUsage: { used: 0, quota: 10 } });

    expect(screen.getByText('AI today: 0 of 10')).toBeTruthy();
  });

  it('shows a quota that is used up as it is', () => {
    open({ locale: 'es', aiUsage: { used: 10, quota: 10 } });

    expect(screen.getByText('IA de hoy: 10 de 10')).toBeTruthy();
  });
});
