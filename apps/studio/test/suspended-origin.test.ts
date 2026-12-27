import { restoreSite, suspendSite } from '@marea/db';
import { beforeEach, describe, expect, it } from 'vitest';
import { siteOfOrigin } from '../app/apps/public-visitor.server.ts';
import { resetTables } from './setup.ts';
import { addressOf, seedHostedSites, visitorTest } from './visitor-kit.ts';

const FIRST = '01890000-0000-7000-8000-000000000001';
const SECOND = '01890000-0000-7000-8000-000000000002';
const NOW = Date.UTC(2026, 1, 1, 12);

const deps = { env: visitorTest, allowLocalhost: false };
const originOf = (index: number) => `https://${addressOf(index)}`;

beforeEach(async () => {
  await resetTables();
  await seedHostedSites([FIRST, SECOND]);
});

describe('visitor origin of a suspended site', () => {
  it('accepts a site that is not suspended', async () => {
    await expect(siteOfOrigin(originOf(0), deps)).resolves.toEqual({
      origin: originOf(0),
      siteId: FIRST,
    });
  });

  it('refuses every visitor action of a suspended site and only of that site', async () => {
    await suspendSite(visitorTest.DB, FIRST, NOW);

    await expect(siteOfOrigin(originOf(0), deps)).resolves.toBeUndefined();
    await expect(siteOfOrigin(originOf(1), deps)).resolves.toMatchObject({ siteId: SECOND });
  });

  it('accepts the site again once it is restored', async () => {
    await suspendSite(visitorTest.DB, FIRST, NOW);
    await restoreSite(visitorTest.DB, FIRST);

    await expect(siteOfOrigin(originOf(0), deps)).resolves.toMatchObject({ siteId: FIRST });
  });
});
