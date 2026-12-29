import { describe, expect, it } from 'vitest';
import {
  listPanelCharges,
  listPanelSubscribers,
  openSiteScope,
  purgeExpiredSessions,
  purgeExpiredVerifications,
} from '../src/index.ts';
import { ana, clock, countingDatabase, create, planDetails, useDatabase } from './setup.ts';

useDatabase();

const LIST_BIND = (siteId: string) => (marks: number) =>
  Array.from({ length: marks }, (_, index) => (index === 0 ? siteId : 50));

const NUMBERS = (marks: number) => Array.from({ length: marks }, () => 1);

describe('indexes of the panel lists and the auth purge', () => {
  it.each([
    [
      'newest subscribers',
      listPanelSubscribers,
      /SEARCH subscribers USING INDEX subscribers_site_created_idx/,
    ],
    [
      'newest due date charges',
      listPanelCharges,
      /SEARCH charges USING (COVERING )?INDEX charges_site_due_idx/,
    ],
  ])(
    'reads the %s of a site from its index, with no sort and no scan',
    async (_label, list, index) => {
      const { id } = await create(ana(), 'ana-site');
      const queries: string[] = [];

      await list(openSiteScope({ d1: countingDatabase(queries), now: () => clock.now }), id);
      const details = await planDetails(queries[0] ?? '', LIST_BIND(id));

      expect(details).toMatch(index);
      expect(details).not.toMatch(/SCAN subscribers|SCAN charges|TEMP B-TREE/);
    },
  );

  it('finds expired sessions and verifications by their expiry index', async () => {
    const queries: string[] = [];
    const d1 = countingDatabase(queries);

    await purgeExpiredSessions(d1, { now: 1, size: 10 });
    await purgeExpiredVerifications(d1, { now: 1, size: 10 });
    const select = (table: string) =>
      queries.find((query) => query.includes(`from ${table} where`));
    const sessions = await planDetails(select('session') ?? '', NUMBERS);
    const verifications = await planDetails(select('verification') ?? '', NUMBERS);

    expect(sessions).toMatch(/SEARCH session USING (COVERING )?INDEX session_expires_idx/);
    expect(verifications).toMatch(
      /SEARCH verification USING (COVERING )?INDEX verification_expires_idx/,
    );
    expect(`${sessions} ${verifications}`).not.toMatch(/SCAN session|SCAN verification/);
  });
});
