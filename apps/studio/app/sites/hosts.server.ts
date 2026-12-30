import { listHeldHosts, reserveSystemKvWrite } from '@marea/db';
import { addressOf, hostKey, hostRedirect, MINUTE_MS, readHost, SECOND_MS } from '@marea/schema';
import { appEnv } from '../auth/services.server.ts';

const MIN_REDIRECT_MS = 5 * MINUTE_MS;
const HELD_PER_RUN = 100;

interface HostWrite {
  key: string;
  siteId: string;
  value: string | null;
  expiration?: number;
}

interface Held {
  slug: string;
  releasedAt: number;
}

export function hostWrites(site: { id: string; slug: string }, held: Held[], now: number) {
  const writes: HostWrite[] = [
    { key: hostKey(addressOf(site.slug)), siteId: site.id, value: site.id },
  ];
  for (const old of held) {
    const key = hostKey(addressOf(old.slug));
    writes.push(
      old.releasedAt - now > MIN_REDIRECT_MS
        ? {
            key,
            siteId: site.id,
            value: hostRedirect(site.id, site.slug),
            expiration: Math.floor(old.releasedAt / SECOND_MS),
          }
        : { key, siteId: site.id, value: null },
    );
  }
  return writes;
}

const isStale = (write: HostWrite, current: string | null) =>
  write.value === null
    ? current !== null && readHost(current)?.siteId === write.siteId
    : current !== write.value;

export async function outdated(writes: HostWrite[]) {
  const { SITE_HOSTS } = appEnv();
  const values = await Promise.all(writes.map((write) => SITE_HOSTS.get(write.key)));
  return writes.filter((write, index) => isStale(write, values[index] ?? null));
}

export async function applyHostWrite({ key, value, expiration }: HostWrite) {
  const { SITE_HOSTS } = appEnv();
  if (value === null) await SITE_HOSTS.delete(key);
  else await SITE_HOSTS.put(key, value, expiration === undefined ? undefined : { expiration });
}

export async function syncHeldHosts(now: number) {
  const { DB, KV_DAILY_WRITE_LIMIT: kvDailyLimit } = appEnv();
  const rows = await listHeldHosts(DB, now, HELD_PER_RUN);
  const wanted = new Map<string, HostWrite>();
  for (const row of rows) {
    const site = { id: row.siteId, slug: row.slug };
    for (const write of hostWrites(
      site,
      [{ slug: row.previous, releasedAt: row.releasedAt }],
      now,
    )) {
      wanted.set(write.key, write);
    }
  }
  for (const write of await outdated([...wanted.values()])) {
    if (!(await reserveSystemKvWrite(DB, now, kvDailyLimit))) return;
    await applyHostWrite(write);
  }
}
