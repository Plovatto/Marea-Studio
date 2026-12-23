import { describe, expect, it } from 'vitest';
import { visibleModules } from '../src/index.ts';
import { published } from './fixtures.ts';

describe('panel modules', () => {
  it('shows the plans module to every role while the plans app is on', () => {
    for (const role of ['owner', 'equipe', 'financeiro']) {
      expect(visibleModules(published(), role)).toEqual(['plans']);
    }
  });

  it('hides the module when the app is off', () => {
    expect(visibleModules(published({}, undefined, false), 'owner')).toEqual([]);
  });

  it('keeps a module that still holds live data, for the roles of the module only', () => {
    expect(visibleModules(published({}, undefined, false), 'financeiro', ['plans'])).toEqual([
      'plans',
    ]);
    expect(visibleModules(undefined, 'equipe', ['plans'])).toEqual(['plans']);
    expect(visibleModules(published(), 'owner', ['plans'])).toEqual(['plans']);
    expect(visibleModules(published({}, undefined, false), 'visitor', ['plans'])).toEqual([]);
    expect(visibleModules(published({}, undefined, false), 'owner', [])).toEqual([]);
  });

  it('shows nothing for a site with no app', () => {
    expect(visibleModules({ apps: {}, sections: [] }, 'owner')).toEqual([]);
  });

  it('ignores apps that have no panel module', () => {
    const site = { apps: { whatsapp: { enabled: true, config: {} } } };

    expect(visibleModules(site, 'owner')).toEqual([]);
  });

  it('shows nothing to a role outside the closed list', () => {
    expect(visibleModules(published(), 'visitor')).toEqual([]);
    expect(visibleModules(published(), '')).toEqual([]);
  });

  it('shows nothing when the published copy is missing or malformed', () => {
    for (const value of [
      undefined,
      null,
      'text',
      7,
      [],
      {},
      { apps: [] },
      { apps: { plans: 1 } },
    ]) {
      expect(visibleModules(value, 'owner')).toEqual([]);
    }
    expect(visibleModules({ apps: { plans: { enabled: 'yes' } } }, 'owner')).toEqual([]);
  });
});
