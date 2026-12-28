import { describe, expect, it } from 'vitest';
import { statisticsFlagOf, statisticsFlagState } from '../src/index.ts';

describe('the statistics flag', () => {
  it.each([
    ['an app that is on', { apps: { statistics: { enabled: true } } }, '1'],
    ['an app that is off', { apps: { statistics: { enabled: false } } }, '0'],
    ['a site without the app', { apps: {} }, '0'],
  ])('is written for %s', (_name, site, flag) => {
    expect(statisticsFlagOf(site)).toBe(flag);
  });

  it.each([
    ['1', 'on'],
    ['0', 'off'],
    [undefined, 'unknown'],
    ['', 'unknown'],
    ['true', 'unknown'],
  ])('reads %s as %s', (flag, state) => {
    expect(statisticsFlagState(flag)).toBe(state);
  });
});
