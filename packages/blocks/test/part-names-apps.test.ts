import { describe, expect, it, vi } from 'vitest';
import { hero } from './fixtures.ts';

async function partNamesWithStubbedForms() {
  vi.resetModules();
  vi.doMock('@marea/schema/values', async (original) => ({
    ...(await original<object>()),
    hostsLiveForm: (
      site: { apps: Record<string, { enabled: boolean } | undefined> },
      app: string,
    ) => site.apps[app]?.enabled === true,
  }));
  return (await import('../src/part-names.ts')).partNamesOf;
}

const withApps = (apps: Record<string, { enabled: boolean }>) => ({
  apps: apps as never,
  sections: [hero],
});

describe('parts of the apps a page hosts', () => {
  it.each([
    ['booking', 'booking-live'],
    ['contact_form', 'contact-live'],
    ['mailing_list', 'newsletter-live'],
    ['testimonial_requests', 'testimonial-live'],
    ['plans', 'subscribe-dialog'],
  ])('names the part of %s when the page hosts its live form', async (app, name) => {
    const partNamesOf = await partNamesWithStubbedForms();
    expect(partNamesOf(withApps({ [app]: { enabled: true } }))).toEqual([name]);
  });

  it('names one part for each app that is on, once', async () => {
    const partNamesOf = await partNamesWithStubbedForms();
    const names = partNamesOf(
      withApps({
        booking: { enabled: true },
        mailing_list: { enabled: true },
        plans: { enabled: false },
      }),
    );

    expect(names).toEqual(['booking-live', 'newsletter-live']);
  });

  it('names nothing for apps that have no part', async () => {
    const partNamesOf = await partNamesWithStubbedForms();
    expect(
      partNamesOf(withApps({ location: { enabled: true }, translation: { enabled: true } })),
    ).toEqual([]);
  });
});
