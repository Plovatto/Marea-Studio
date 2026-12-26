import { DOMAIN_LIMITS } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import {
  addDomain,
  beginDeletion,
  claimDomainCheck,
  claimDomainsToCheck,
  countProvedDomains,
  DbError,
  finishDeletion,
  dropDomain,
  findActiveDomainSite,
  findDomain,
  listDomains,
  observeDomain,
  openSiteScope,
  readDomain,
  removeDomain,
  verifyDomain,
} from '../src/index.ts';
import { ana, bia, clock, create, DAY, DB, exec, START, useDatabase } from './setup.ts';

useDatabase();

const HOST = 'www.loja.com.br';

async function siteOf(owner = ana(), slug = 'loja') {
  return (await create(owner, slug)).id;
}

const codeOf = async (run: () => Promise<unknown>) => {
  try {
    await run();
  } catch (error) {
    return error instanceof DbError ? error.code : 'OTHER';
  }
  return undefined;
};

const scope = () => openSiteScope({ d1: DB, now: () => clock.now });

const stored = (hostname: string) =>
  DB.prepare('select * from domains where hostname = ?').bind(hostname).first();

const total = async () =>
  (await DB.prepare('select count(*) as total from domains').first<{ total: number }>())?.total;

let counter = 0;

async function seed(siteId: string, state = 'pending', hostname = '', proved = true) {
  counter += 1;
  const name = hostname || `seed${String(counter)}.example.com`;
  await exec(
    `insert into domains (id, site_id, hostname, state, reason, challenge, verified_at, created_at, updated_at)
     values (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    `id-${String(counter)}`,
    siteId,
    name,
    state,
    state === 'error' ? 'dns' : null,
    `marea-${String(counter).padStart(32, '0')}`,
    proved ? clock.now : null,
    clock.now,
    clock.now,
  );
  return `id-${String(counter)}`;
}

describe('adding a domain', () => {
  it('stores a pending domain for the owner of the site', async () => {
    const siteId = await siteOf();

    const { domain, created } = await addDomain(ana(), siteId, HOST);

    expect(created).toBe(true);
    expect(domain).toMatchObject({
      siteId,
      hostname: HOST,
      state: 'pending',
      reason: null,
      providerId: null,
      checkedAt: null,
    });
    expect(await listDomains(ana(), siteId)).toHaveLength(1);
  });

  it('treats the same request twice as one domain', async () => {
    const siteId = await siteOf();

    const first = await addDomain(ana(), siteId, HOST);
    const again = await addDomain(ana(), siteId, HOST);

    expect(again.created).toBe(false);
    expect(again.domain.id).toBe(first.domain.id);
    expect(await total()).toBe(1);
  });

  it('lets two sites hold the same hostname while neither has proved it', async () => {
    const mine = await siteOf();
    const theirs = await siteOf(bia(), 'outra');

    await addDomain(bia(), theirs, HOST);
    const second = await addDomain(ana(), mine, HOST);

    expect(second.created).toBe(true);
    expect(await total()).toBe(2);
  });

  it('keeps a domain of another site that is not proved out of the way of the real owner', async () => {
    const mine = await siteOf();
    const theirs = await siteOf(bia(), 'outra');
    const squatter = await addDomain(bia(), theirs, HOST);
    const owner = await addDomain(ana(), mine, HOST);

    const result = await verifyDomain(scope(), owner.domain.id);

    expect(result?.row.verifiedAt).toBe(START);
    expect(result?.evicted.map((row) => row.id)).toEqual([squatter.domain.id]);
    expect(await stored(HOST)).toMatchObject({ site_id: mine });
    expect(await total()).toBe(1);
  });

  it('lets the newest proof win over an older one and reports who was evicted', async () => {
    const mine = await siteOf();
    const theirs = await siteOf(bia(), 'outra');
    const first = await addDomain(bia(), theirs, HOST);
    await verifyDomain(scope(), first.domain.id);
    clock.now += 1000;
    const second = await addDomain(ana(), mine, HOST);

    const result = await verifyDomain(scope(), second.domain.id);

    expect(result?.evicted.map((row) => row.siteId)).toEqual([theirs]);
    expect(result?.evicted.every((row) => row.verifiedAt === START)).toBe(true);
    expect(await findDomain(scope(), first.domain.id)).toBeUndefined();
    expect(await findActiveDomainSite(scope(), HOST)).toBeUndefined();
    expect(await stored(HOST)).toMatchObject({ site_id: mine, verified_at: START + 1000 });
  });

  it('counts only proved domains against the 100 of the product', async () => {
    const holder = await siteOf(bia(), 'outra');
    for (let index = 0; index < DOMAIN_LIMITS.total; index += 1)
      await seed(holder, 'pending', '', false);
    const siteId = await siteOf();

    const { domain } = await addDomain(ana(), siteId, HOST);

    expect((await verifyDomain(scope(), domain.id))?.row.verifiedAt).toBe(START);
    expect(await countProvedDomains(scope())).toBe(1);
  });

  it('refuses the proof that would be the 101st and leaves the domain unproved', async () => {
    const holder = await siteOf(bia(), 'outra');
    for (let index = 0; index < DOMAIN_LIMITS.total; index += 1) await seed(holder);
    const siteId = await siteOf();
    const { domain } = await addDomain(ana(), siteId, HOST);
    await addDomain(ana(), siteId, 'second.example.com');

    expect(await codeOf(() => verifyDomain(scope(), domain.id))).toBe('DOMAIN_FULL');

    expect(await stored(HOST)).toMatchObject({ verified_at: null });
    expect(await countProvedDomains(scope())).toBe(DOMAIN_LIMITS.total);
  });

  it('takes the last free place at 99 and replaces a rival of the same hostname at 100', async () => {
    const holder = await siteOf(bia(), 'outra');
    for (let index = 0; index < DOMAIN_LIMITS.total - 2; index += 1) await seed(holder);
    const siteId = await siteOf();
    const { domain } = await addDomain(ana(), siteId, HOST);
    const rival = await siteOf(bia(), 'terceira');
    const old = await seed(rival, 'pending', 'rival.example.com');
    const next = await addDomain(ana(), siteId, 'rival.example.com');

    expect((await verifyDomain(scope(), domain.id))?.row.verifiedAt).toBe(START);
    expect(await countProvedDomains(scope())).toBe(DOMAIN_LIMITS.total);
    expect((await verifyDomain(scope(), next.domain.id))?.evicted.map((row) => row.id)).toEqual([
      old,
    ]);
    expect(await countProvedDomains(scope())).toBe(DOMAIN_LIMITS.total);
  });

  it("answers NOT_FOUND for another owner's site and for a missing site", async () => {
    const theirs = await siteOf(bia(), 'outra');

    expect(await codeOf(() => addDomain(ana(), theirs, HOST))).toBe('NOT_FOUND');
    expect(await codeOf(() => addDomain(ana(), '01890000-0000-7000-8000-000000000000', HOST))).toBe(
      'NOT_FOUND',
    );
    expect(await total()).toBe(0);
  });

  it('allows a few domains per site and no more', async () => {
    const siteId = await siteOf();
    for (let index = 0; index < DOMAIN_LIMITS.perSite; index += 1) {
      await addDomain(ana(), siteId, `d${String(index)}.example.com`);
    }

    expect(await codeOf(() => addDomain(ana(), siteId, 'extra.example.com'))).toBe(
      'DOMAIN_SITE_LIMIT',
    );
    const again = await addDomain(ana(), siteId, 'd0.example.com');
    expect(again.created).toBe(false);
  });

  it('limits how many domains one user connects per day and resets the next day', async () => {
    const siteId = await siteOf();
    for (let index = 0; index < DOMAIN_LIMITS.dailyAdds; index += 1) {
      const { domain } = await addDomain(ana(), siteId, `d${String(index)}.example.com`);
      await removeDomain(ana(), siteId, domain.id);
    }

    expect(await codeOf(() => addDomain(ana(), siteId, 'late.example.com'))).toBe(
      'DOMAIN_DAILY_LIMIT',
    );
    clock.now = START + DAY;
    expect((await addDomain(ana(), siteId, 'late.example.com')).created).toBe(true);
  });

  it('does not spend the daily limit on a repeated request', async () => {
    const siteId = await siteOf();
    await addDomain(ana(), siteId, HOST);
    for (let index = 0; index < DOMAIN_LIMITS.dailyAdds + 2; index += 1) {
      await addDomain(ana(), siteId, HOST);
    }

    expect((await addDomain(ana(), siteId, 'new.example.com')).created).toBe(true);
  });
});

describe('what the database enforces by itself', () => {
  it('has a unique index on a proved hostname and one on a hostname per site', async () => {
    const mine = await siteOf();
    const theirs = await siteOf(bia(), 'outra');
    await seed(mine, 'pending', HOST);

    await expect(seed(theirs, 'pending', HOST)).rejects.toThrow(/UNIQUE constraint failed/);
    await expect(seed(mine, 'pending', HOST, false)).rejects.toThrow(/UNIQUE constraint failed/);
    await seed(theirs, 'pending', HOST, false);
    await seed(theirs, 'pending', 'other.example.com', false);
    expect(await total()).toBe(3);
  });

  it.each([
    ['an unknown state', 'paused', null, 'www.loja.com.br'],
    ['an error without a reason', 'error', null, 'www.loja.com.br'],
    ['a reason outside the closed list', 'error', 'unknown', 'www.loja.com.br'],
    ['a reason on a pending domain', 'pending', 'dns', 'www.loja.com.br'],
    ['an upper case hostname', 'pending', null, 'WWW.loja.com.br'],
    ['a hostname that is too short', 'pending', null, 'a.b'],
    ['a hostname that is too long', 'pending', null, `${'a'.repeat(250)}.com`],
  ])('refuses %s', async (_name, state, reason, hostname) => {
    const siteId = await siteOf();

    await expect(
      exec(
        'insert into domains (id, site_id, hostname, state, reason, challenge, verified_at, created_at, updated_at) values (?, ?, ?, ?, ?, ?, 0, 0, 0)',
        'row-1',
        siteId,
        hostname,
        state,
        reason,
        'marea-00000000000000000000000000000000',
      ),
    ).rejects.toThrow(/CHECK constraint failed/);
  });

  it('refuses a domain of a site that does not exist', async () => {
    await expect(seed('01890000-0000-7000-8000-000000000000')).rejects.toThrow(/FOREIGN KEY/);
  });

  it('goes away with the site', async () => {
    const siteId = await siteOf();
    await addDomain(ana(), siteId, HOST);

    await beginDeletion(ana(), siteId, 'loja');
    await finishDeletion(ana(), siteId);

    expect(await total()).toBe(0);
  });
});

describe('reading and removing', () => {
  it("lists only the domains of the owner's site", async () => {
    const mine = await siteOf();
    const theirs = await siteOf(bia(), 'outra');
    await addDomain(ana(), mine, HOST);
    await addDomain(bia(), theirs, 'www.outra.com.br');

    expect((await listDomains(ana(), mine)).map((row) => row.hostname)).toEqual([HOST]);
    expect(await codeOf(() => listDomains(ana(), theirs))).toBe('NOT_FOUND');
  });

  it('reads a domain only through its own owned site', async () => {
    const mine = await siteOf();
    const theirs = await siteOf(bia(), 'outra');
    const { domain } = await addDomain(bia(), theirs, HOST);

    expect(await codeOf(() => readDomain(ana(), mine, domain.id))).toBe('NOT_FOUND');
    expect(await codeOf(() => readDomain(ana(), theirs, domain.id))).toBe('NOT_FOUND');
    expect((await readDomain(bia(), theirs, domain.id)).hostname).toBe(HOST);
  });

  it('does not let another owner remove a domain, even with the right ids', async () => {
    const theirs = await siteOf(bia(), 'outra');
    await siteOf();
    const { domain } = await addDomain(bia(), theirs, HOST);

    expect(await removeDomain(ana(), theirs, domain.id)).toBe(false);
    expect(await stored(HOST)).not.toBeNull();
    expect(await removeDomain(bia(), theirs, domain.id)).toBe(true);
    expect(await removeDomain(bia(), theirs, domain.id)).toBe(false);
  });
});

describe('proving the domain', () => {
  it('gives each domain its own challenge token', async () => {
    const siteId = await siteOf();

    const first = await addDomain(ana(), siteId, HOST);
    const second = await addDomain(ana(), siteId, 'other.example.com');

    expect(first.domain.challenge).toMatch(/^marea-[0-9a-f]{32}$/);
    expect(second.domain.challenge).not.toBe(first.domain.challenge);
    expect(first.domain.verifiedAt).toBeNull();
  });

  it('keeps the same challenge when the same request is repeated', async () => {
    const siteId = await siteOf();
    const first = await addDomain(ana(), siteId, HOST);

    const again = await addDomain(ana(), siteId, HOST);

    expect(again.domain.challenge).toBe(first.domain.challenge);
  });

  it('records the proof once', async () => {
    const siteId = await siteOf();
    const { domain } = await addDomain(ana(), siteId, HOST);

    const first = await verifyDomain(scope(), domain.id);
    clock.now += 1000;
    const again = await verifyDomain(scope(), domain.id);

    expect(first?.row).toMatchObject({ verifiedAt: START, updatedAt: START });
    expect(again?.row).toMatchObject({ verifiedAt: START, updatedAt: START });
    expect(again?.evicted).toEqual([]);
    expect(await verifyDomain(scope(), 'missing')).toBeUndefined();
  });

  it('moves the change time when the proof is recorded', async () => {
    const siteId = await siteOf();
    const { domain } = await addDomain(ana(), siteId, HOST);
    clock.now += 5000;

    const result = await verifyDomain(scope(), domain.id);

    expect(result?.row).toMatchObject({ verifiedAt: START + 5000, updatedAt: START + 5000 });
  });

  it('refuses an active row without a proof in the database itself', async () => {
    const siteId = await siteOf();

    await expect(seed(siteId, 'active', HOST, false)).rejects.toThrow(/CHECK constraint failed/);
  });
});

describe('observing the provider', () => {
  const pending = async (proved = true) => {
    const siteId = await siteOf();
    const { domain } = await addDomain(ana(), siteId, HOST);
    if (proved) await verifyDomain(scope(), domain.id);
    return { siteId, id: domain.id };
  };

  it('moves pending to active and keeps the provider id', async () => {
    const { id } = await pending();

    const row = await observeDomain(scope(), id, 'pending', {
      state: 'active',
      providerId: 'cf-1',
    });

    expect(row).toMatchObject({ state: 'active', providerId: 'cf-1', reason: null });
  });

  it('does not activate a domain that was never proved', async () => {
    const { id } = await pending(false);

    expect(await observeDomain(scope(), id, 'pending', { state: 'active' })).toBeUndefined();
    expect(await stored(HOST)).toMatchObject({ state: 'pending' });
  });

  it('records the reason when it moves to error and clears it when it recovers', async () => {
    const { id } = await pending();

    expect(
      await observeDomain(scope(), id, 'pending', { state: 'error', reason: 'ssl' }),
    ).toMatchObject({ state: 'error', reason: 'ssl' });
    expect(
      await observeDomain(scope(), id, 'error', { state: 'error', reason: 'dns' }),
    ).toMatchObject({ reason: 'dns' });
    expect(await observeDomain(scope(), id, 'error', { state: 'pending' })).toMatchObject({
      state: 'pending',
      reason: null,
    });
  });

  it('refuses an error without a reason by giving it the provider reason', async () => {
    const { id } = await pending();

    expect(await observeDomain(scope(), id, 'pending', { state: 'error' })).toMatchObject({
      reason: 'provider',
    });
  });

  it('never moves an active domain back to pending', async () => {
    const { id } = await pending();
    await observeDomain(scope(), id, 'pending', { state: 'active', providerId: 'cf-1' });

    expect(await observeDomain(scope(), id, 'active', { state: 'pending' })).toBeUndefined();
    expect(await stored(HOST)).toMatchObject({ state: 'active' });
  });

  it('ignores an observation made from a state that is no longer the current one', async () => {
    const { id } = await pending();
    await observeDomain(scope(), id, 'pending', { state: 'error', reason: 'dns' });

    expect(await observeDomain(scope(), id, 'pending', { state: 'active' })).toBeUndefined();
    expect(await stored(HOST)).toMatchObject({ state: 'error' });
  });

  it('applies the same observation twice with the same result', async () => {
    const { id } = await pending();

    await observeDomain(scope(), id, 'pending', { state: 'active', providerId: 'cf-1' });
    const again = await observeDomain(scope(), id, 'active', {
      state: 'active',
      providerId: 'cf-1',
    });

    expect(again).toMatchObject({ state: 'active', providerId: 'cf-1' });
  });

  it('moves the change time only when the state changes', async () => {
    const { id } = await pending();
    clock.now += 1000;

    expect(
      await observeDomain(scope(), id, 'pending', { state: 'pending', providerId: 'cf-1' }),
    ).toMatchObject({ updatedAt: START });
    expect(await observeDomain(scope(), id, 'pending', { state: 'active' })).toMatchObject({
      updatedAt: START + 1000,
    });
  });

  it('finds the site of a domain only while it is active', async () => {
    const { siteId, id } = await pending();

    expect(await findActiveDomainSite(scope(), HOST)).toBeUndefined();
    await observeDomain(scope(), id, 'pending', { state: 'active' });
    expect(await findActiveDomainSite(scope(), HOST)).toBe(siteId);
    await observeDomain(scope(), id, 'active', { state: 'error', reason: 'dns' });
    expect(await findActiveDomainSite(scope(), HOST)).toBeUndefined();
    expect(await findActiveDomainSite(scope(), 'www.other.com.br')).toBeUndefined();
  });

  it('reads and drops a domain by id without an owner', async () => {
    const { id } = await pending();

    expect(await findDomain(scope(), id)).toMatchObject({ hostname: HOST });
    expect(await dropDomain(scope(), id)).toBe(true);
    expect(await dropDomain(scope(), id)).toBe(false);
    expect(await findDomain(scope(), id)).toBeUndefined();
  });
});

describe('claiming a check', () => {
  const GAP = 30_000;

  it('lets one check through per gap and answers the current row in between', async () => {
    const siteId = await siteOf();
    const { domain } = await addDomain(ana(), siteId, HOST);

    expect(await claimDomainCheck(ana(), siteId, domain.id, GAP)).toMatchObject({ id: domain.id });
    expect(await claimDomainCheck(ana(), siteId, domain.id, GAP)).toBeUndefined();
    clock.now += GAP;
    expect(await claimDomainCheck(ana(), siteId, domain.id, GAP)).toMatchObject({ id: domain.id });
  });

  it('answers NOT_FOUND for another owner and for an unknown id', async () => {
    const theirs = await siteOf(bia(), 'outra');
    const { domain } = await addDomain(bia(), theirs, HOST);

    expect(await codeOf(() => claimDomainCheck(ana(), theirs, domain.id, GAP))).toBe('NOT_FOUND');
    expect(await codeOf(() => claimDomainCheck(bia(), theirs, 'missing', GAP))).toBe('NOT_FOUND');
  });

  it('sweeps pending domains by age and active ones only when stale, within the limit', async () => {
    const siteId = await siteOf();
    const fresh = await seed(siteId, 'pending');
    const quiet = await seed(siteId, 'active');
    const old = await seed(siteId, 'active');
    await exec('update domains set checked_at = ? where id = ?', START - 2 * DAY, old);
    await exec('update domains set checked_at = ? where id = ?', START - 1000, quiet);
    const sweep = { limit: 10, pendingGapMs: 600_000, staleMs: DAY };

    const first = await claimDomainsToCheck(scope(), sweep);
    const second = await claimDomainsToCheck(scope(), sweep);

    expect(first.map((row) => row.id).sort((a, b) => a.localeCompare(b))).toEqual(
      [fresh, old].sort((a, b) => a.localeCompare(b)),
    );
    expect(second).toEqual([]);
  });

  it('never claims more than the limit', async () => {
    const siteId = await siteOf();
    for (let index = 0; index < 5; index += 1) await seed(siteId, 'pending');

    const rows = await claimDomainsToCheck(scope(), {
      limit: 2,
      pendingGapMs: 1000,
      staleMs: DAY,
    });

    expect(rows).toHaveLength(2);
  });
});
