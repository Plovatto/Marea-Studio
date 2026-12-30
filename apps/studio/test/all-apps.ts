import {
  enableApp,
  enableSiteWide,
  publishedBookingConfig,
  publishedConsent,
  publishedContactFields,
} from '@marea/apps-kit';
import { testimonialFormText } from '@marea/i18n/site';
import {
  addressOf,
  BOOKING_BUSY_PATH,
  BOOKING_PATH,
  bookableDays,
  bookingVersion,
  consentVersion,
  CONTACT_PATH,
  contactSignature,
  freeStarts,
  NEWSLETTER_PATH,
  siteSchema,
  STATISTICS_PATH,
  TESTIMONIAL_PATH,
  type Site,
} from '@marea/schema';
import { expect } from 'vitest';
import { createSection } from '../app/lib/sections.ts';
import { defaultSite } from '../app/sites/default-site.ts';
import worker from '../workers/app.ts';
import { outside, postBody } from './setup.ts';
import { visitorRequest, visitorTest } from './visitor-kit.ts';

export const PRIVATE = 'Private Núñez';
export const GUEST_EMAIL = 'private.guest@example.test';
export const GUEST_PHONE = '+55 11 91234-5678';
export const BOOKED_PHONE = '+5511912345678';

const BROWSER = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0 Safari/537.36';
const TEXTS = { label: 'Hello', message: 'Hello' };
const SERVICE = { bookingService: 'Consulta' };

const HOSTED = [
  ['contact_form', 'contact', 'contactsec1'],
  ['mailing_list', 'newsletter', 'newslettr01'],
  ['testimonial_requests', 'testimonials', 'testimsec01'],
  ['booking', 'booking', 'bookingsec1'],
] as const;

export function allAppsSite(minutes: 60 | 120 = 60): Site {
  const site = HOSTED.reduce<Site>(
    (current, [app, type, id]) =>
      enableApp(
        current,
        app,
        createSection(type, id, 'en'),
        app === 'booking' ? SERVICE : undefined,
      ),
    enableSiteWide(defaultSite('Loja', 'en'), 'statistics', TEXTS),
  );
  const { booking } = site.apps;
  if (!booking) throw new Error('the page has no agenda');
  const services = booking.config.services.map((service) => ({ ...service, minutes }));
  const config = { ...booking.config, services, ownerSaved: true };
  return siteSchema.parse({ ...site, apps: { ...site.apps, booking: { ...booking, config } } });
}

export async function saveAndPublish(siteId: string, cookie: string, site: Site, rev: number) {
  const saved = await postBody(`/editar/${siteId}/rascunho`, cookie, JSON.stringify({ rev, site }));
  expect(saved.status).toBe(200);
  const { rev: next } = await saved.json<{ rev: number }>();
  const published = await postBody(
    `/editar/${siteId}/publicar`,
    cookie,
    JSON.stringify({ rev: next }),
  );
  expect(published.status).toBe(200);
  return next;
}

export const publishedOf = async (siteId: string): Promise<unknown> =>
  (await visitorTest.BUCKET.get(`sites/${siteId}/published.json`))?.json();

function present<Value>(value: Value | undefined): Value {
  if (value === undefined) throw new Error('missing on the published page');
  return value;
}

const contactAnswer = (type: string) => {
  if (type === 'email') return GUEST_EMAIL;
  return type === 'phone' ? GUEST_PHONE : PRIVATE;
};

let serial = 0;

const requestId = () => `request-${String(++serial).padStart(10, '0')}`;

export async function visitorsOf(siteId: string, slug: string, now: number) {
  const page = await publishedOf(siteId);
  const origin = `https://${addressOf(slug)}`;
  const fields = present(publishedContactFields(page));
  const consent = present(publishedConsent(page));
  const agenda = present(publishedBookingConfig(page));
  const service = present(agenda.services[0]);
  const day = present(bookableDays(agenda, now)[2]);
  const starts = freeStarts({ config: agenda, serviceId: service.id, day, now, busy: [] });

  const call = async (path: string, payload: unknown, ip: string, method = 'POST') => {
    const before = outside.captcha;
    outside.captcha = { hostname: 'studio.test', action: 'visitor-check', cdata: siteId };
    const headers = { 'cf-connecting-ip': ip, 'user-agent': BROWSER };
    const response = await worker.fetch(visitorRequest(path, origin, payload, headers, method));
    outside.captcha = before;
    return response;
  };
  const form = (body: object) => ({ requestId: requestId(), turnstile: 'token', ...body });
  const IP = '203.0.113.9';

  return {
    day,
    starts,
    contact: (ip = IP) =>
      call(
        CONTACT_PATH,
        form({
          form: contactSignature(fields),
          answers: Object.fromEntries(fields.map(({ id, type }) => [id, contactAnswer(type)])),
        }),
        ip,
      ),
    newsletter: (email = GUEST_EMAIL, ip = IP) =>
      call(
        NEWSLETTER_PATH,
        form({ form: consentVersion(consent), lang: 'en', email, consent: true }),
        ip,
      ),
    testimonial: (ip = IP) =>
      call(
        TESTIMONIAL_PATH,
        form({
          form: consentVersion(testimonialFormText('en')),
          lang: 'en',
          author: PRIVATE,
          role: 'Owner',
          text: 'They answered the same day.',
          showName: true,
        }),
        ip,
      ),
    book: (start = present(starts[0]), ip = IP) =>
      call(
        BOOKING_PATH,
        form({
          form: bookingVersion(agenda),
          serviceId: service.id,
          start,
          name: PRIVATE,
          phoneCountry: 'BR',
          phone: GUEST_PHONE,
          email: GUEST_EMAIL,
        }),
        ip,
      ),
    busy: (ip = IP) =>
      call(`${BOOKING_BUSY_PATH}?form=${bookingVersion(agenda)}&day=${day}`, null, ip, 'GET'),
    open: (ip = IP) => call(STATISTICS_PATH, { kind: 'visit' }, ip),
    click: (button: string, ip = IP) => call(STATISTICS_PATH, { kind: 'click', button }, ip),
  };
}
