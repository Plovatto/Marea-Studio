import { describe, expect, it } from 'vitest';
import { observed } from './d1-meter.ts';
import { createOwnedSite, get, signInByCode, withApp } from './setup.ts';

withApp();

const GUARDED_DATA =
  /\b(ai_(ledger|usage|quota_config|user_key|key_invite)|site_drafts|site_versions)\b/u;
const STARTED_AT_ONCE = 4;

const guardedReads = (seen: { statements: string[] }) =>
  seen.statements.filter((sql) => GUARDED_DATA.test(sql));

describe('independent reads run together', () => {
  it('the editor reads the draft, the live version and the AI status at once', async () => {
    const { cookie, id } = await createOwnedSite();
    const seen = await observed(async () => {
      expect((await get(`/editar/${id}`, cookie)).status).toBe(200);
    });
    expect(seen.peak).toBeGreaterThanOrEqual(STARTED_AT_ONCE);
    expect(guardedReads(seen).length).toBeGreaterThan(0);
  });

  it('the home page reads sites, panels and the key invite at once', async () => {
    const { cookie } = await createOwnedSite();
    const seen = await observed(async () => {
      expect((await get('/', cookie)).status).toBe(200);
    });
    expect(seen.peak).toBeGreaterThanOrEqual(STARTED_AT_ONCE);
  });

  it('a site of another owner reads no draft, version or AI data', async () => {
    const { id } = await createOwnedSite();
    const stranger = await signInByCode('bia@example.com');
    const seen = await observed(async () => {
      expect((await get(`/editar/${id}`, stranger)).status).toBe(404);
    });
    expect(guardedReads(seen)).toEqual([]);
  });

  it('an unknown site reads no draft, version or AI data', async () => {
    const { cookie } = await createOwnedSite();
    const seen = await observed(async () => {
      expect((await get('/editar/01890000-0000-7000-8000-00000000dead', cookie)).status).toBe(404);
    });
    expect(guardedReads(seen)).toEqual([]);
  });
});
