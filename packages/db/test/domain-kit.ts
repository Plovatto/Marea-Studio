import { clock, DB, seedRows } from './setup.ts';

let counter = 0;

function insertDomain(siteId: string, state: string, hostname: string, proved: boolean) {
  counter += 1;
  const name = hostname || `seed${String(counter)}.example.com`;
  const statement = DB.prepare(
    `insert into domains (id, site_id, hostname, state, reason, challenge, verified_at, created_at, updated_at)
     values (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).bind(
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
  return { id: `id-${String(counter)}`, statement };
}

export async function seed(siteId: string, state = 'pending', hostname = '', proved = true) {
  const { id, statement } = insertDomain(siteId, state, hostname, proved);
  await statement.run();
  return id;
}

export async function seedDomains(siteId: string, count: number, proved = true) {
  await seedRows(count, 0, () => insertDomain(siteId, 'pending', '', proved).statement);
}
