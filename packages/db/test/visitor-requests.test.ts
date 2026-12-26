import { describe, expect, it } from 'vitest';
import { storeFormMessage, visitorRequestSeen, type VisitorForm } from '../src/index.ts';
import { ana, bia, create, request, scope, useDatabase } from './setup.ts';

useDatabase();

const FORMS: VisitorForm[] = ['contact', 'newsletter', 'testimonial'];

const stored = (siteId: string) =>
  storeFormMessage(scope(), siteId, { requestId: request(1), answers: '{"field000001":"Hi"}' });

describe('telling a repeated visitor request', () => {
  it('knows a stored contact message by its site and request id', async () => {
    const { id } = await create(ana(), 'ana-site');
    await stored(id);

    expect(await visitorRequestSeen(scope(), 'contact', id, request(1))).toBe(true);
    expect(await visitorRequestSeen(scope(), 'contact', id, request(2))).toBe(false);
  });

  it('does not know the request on another site or in another form', async () => {
    const first = await create(ana(), 'ana-site');
    const second = await create(bia(), 'bia-site');
    await stored(first.id);

    expect(await visitorRequestSeen(scope(), 'contact', second.id, request(1))).toBe(false);
    for (const form of FORMS.filter((entry) => entry !== 'contact')) {
      expect(await visitorRequestSeen(scope(), form, first.id, request(1))).toBe(false);
    }
  });

  it('refuses an id that no visitor form can have sent, without touching the database', async () => {
    const { id } = await create(ana(), 'ana-site');

    await expect(visitorRequestSeen(scope(), 'contact', id, 'short')).rejects.toThrow();
    await expect(visitorRequestSeen(scope(), 'contact', 'not-an-id', request(1))).rejects.toThrow();
  });
});
