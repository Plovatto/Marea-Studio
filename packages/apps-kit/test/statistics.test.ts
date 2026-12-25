import { siteSchema, type Site } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import {
  acceptsStatistics,
  disableApp,
  enableSiteWide,
  isKnownBot,
  statisticsButtons,
  visibleModules,
} from '../src/index.ts';
import { base } from './fixtures.ts';

const texts = { label: 'Chat', message: 'Hi' };

const on = (): Site => enableSiteWide(base, 'statistics', texts);

const page = (site: Site = on()): unknown => JSON.parse(JSON.stringify(site));

const patched = (patch: (site: Site) => unknown): unknown => page(siteSchema.parse(patch(on())));

const withHero = (change: (hero: Extract<Site['sections'][number], { type: 'hero' }>) => object) =>
  patched((site) => ({
    ...site,
    sections: site.sections.map((section) =>
      section.type === 'hero' ? { ...section, ...change(section) } : section,
    ),
  }));

describe('the statistics app on the site', () => {
  it('turns on with an empty settings object and turns off keeping it', () => {
    const enabled = on();

    expect(enabled.apps.statistics).toEqual({ enabled: true, config: {} });
    expect(disableApp(enabled, 'statistics').apps.statistics).toEqual({
      enabled: false,
      config: {},
    });
    expect(enableSiteWide(disableApp(enabled, 'statistics'), 'statistics', texts)).toEqual(enabled);
  });

  it('turns on again without changing anything when it is already on', () => {
    expect(enableSiteWide(on(), 'statistics', texts)).toEqual(on());
  });

  it('refuses a setting that does not exist', () => {
    const bad = { ...base, apps: { statistics: { enabled: true, config: { track: 1 } } } };

    expect(siteSchema.safeParse(bad).success).toBe(false);
  });
});

describe('the buttons that can be counted', () => {
  it('lists the top menu button, the hero buttons and the call to action button with their text', () => {
    expect(statisticsButtons(page())).toEqual([
      { id: 'nav', text: 'Ver planos', section: null },
      { id: 'hero000001.cta', text: 'Encomendar', section: 'Topo' },
      { id: 'hero000001.cta2', text: 'Ver planos', section: 'Topo' },
      { id: 'cta0000001.button', text: 'Falar agora', section: 'Chamada final' },
    ]);
  });

  it('leaves out a menu button that is off', () => {
    const published = patched((site) => ({ ...site, nav: { ...site.nav, showButton: false } }));

    expect(statisticsButtons(published).map((button) => button.id)).not.toContain('nav');
  });

  it('leaves out hidden buttons, the second hero button and hidden sections', () => {
    expect(
      statisticsButtons(withHero(() => ({ hide: { btn2: true } }))).map((button) => button.id),
    ).toEqual(['nav', 'hero000001.cta', 'cta0000001.button']);
    expect(
      statisticsButtons(withHero(() => ({ hide: { botoes: true } }))).map((button) => button.id),
    ).toEqual(['nav', 'cta0000001.button']);
    expect(
      statisticsButtons(withHero(() => ({ hidden: true }))).map((button) => button.id),
    ).toEqual(['nav', 'cta0000001.button']);
  });

  it('leaves out a button with no text', () => {
    const published = withHero((hero) => ({ content: { ...hero.content, cta2: '' } }));

    expect(statisticsButtons(published).map((button) => button.id)).not.toContain(
      'hero000001.cta2',
    );
  });

  it('lists nothing for a copy that is not a site', () => {
    for (const value of [null, undefined, 3, {}, { apps: {}, sections: [] }, 'x']) {
      expect(statisticsButtons(value)).toEqual([]);
    }
  });
});

describe('accepting an event for the published copy', () => {
  it('accepts a visit and the click of a button that is on the page', () => {
    expect(acceptsStatistics(page(), { kind: 'visit' })).toBe(true);
    expect(acceptsStatistics(page(), { kind: 'click', button: 'nav' })).toBe(true);
    expect(acceptsStatistics(page(), { kind: 'click', button: 'hero000001.cta2' })).toBe(true);
  });

  it('refuses a click on a button that is not on the page, or a section that is not a button', () => {
    for (const button of [
      'hero000001.button',
      'faq0000001.cta',
      'zzzzzzzzzz.cta',
      'cta0000001.cta',
    ]) {
      expect(acceptsStatistics(page(), { kind: 'click', button })).toBe(false);
    }
  });

  it('refuses everything while the app is off or missing', () => {
    for (const published of [page(disableApp(on(), 'statistics')), page(base), null, {}]) {
      expect(acceptsStatistics(published, { kind: 'visit' })).toBe(false);
      expect(acceptsStatistics(published, { kind: 'click', button: 'nav' })).toBe(false);
    }
  });
});

describe('known bots', () => {
  it.each([
    'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
    'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/120 Safari/537.36',
    'curl/8.4.0',
    'Mozilla/5.0 (compatible; bingbot/2.0)',
    'Chrome-Lighthouse',
    'python-requests/2.31',
    '',
    '   ',
    null,
  ])('does not count %s', (agent) => {
    expect(isKnownBot(agent)).toBe(true);
  });

  it.each([
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
    'Mozilla/5.0 (Android 14; Mobile; rv:121.0) Gecko/121.0 Firefox/121.0',
    'Mozilla/5.0 (Linux; Android 10; CUBOT_X30) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36',
  ])('counts a browser: %s', (agent) => {
    expect(isKnownBot(agent)).toBe(false);
  });
});

describe('the statistics module of the panel', () => {
  it('shows to every role while the app is on and hides while it is off', () => {
    for (const role of ['owner', 'equipe', 'financeiro']) {
      expect(visibleModules(page(), role)).toEqual(['statistics']);
    }
    expect(visibleModules(page(disableApp(on(), 'statistics')), 'owner')).toEqual([]);
    expect(visibleModules(page(disableApp(on(), 'statistics')), 'owner', ['statistics'])).toEqual([
      'statistics',
    ]);
    expect(visibleModules(page(), 'visitor')).toEqual([]);
  });
});
