import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import {
  activeHostnamesSql,
  inlineSql,
  siteBySlugSql,
  suspensionSql,
} from '../packages/db/src/suspension-sql.ts';

const SITE_DOMAIN = 'plovatto.dev';
const ACTIONS = ['suspend', 'restore'];
const USAGE = 'usage: node scripts/site-suspension.mjs <suspend|restore> <slug> [--remote]';
const LOCAL_STATE = '../../.wrangler/state';

const [action, slug, flag] = process.argv.slice(2);
if (!ACTIONS.includes(action) || !slug || ![undefined, '--remote'].includes(flag)) {
  process.stderr.write(`${USAGE}\n`);
  process.exit(2);
}
const remote = flag === '--remote';
const target = remote ? ['--remote'] : ['--local', '--persist-to', LOCAL_STATE];
const studio = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'apps', 'studio');
const wranglerBin = createRequire(path.join(studio, 'package.json')).resolve(
  'wrangler/bin/wrangler.js',
);

function wrangler(...args) {
  const run = spawnSync(process.execPath, [wranglerBin, ...args], {
    encoding: 'utf8',
    cwd: studio,
  });
  if (run.status !== 0) {
    process.stderr.write(run.stderr || run.stdout);
    process.exit(1);
  }
  return run.stdout;
}

const rowsOf = (command) =>
  JSON.parse(
    wrangler(
      'd1',
      'execute',
      'marea-studio',
      ...target,
      '--json',
      `--command=${inlineSql(command)}`,
    ),
  )[0]?.results ?? [];

const hostKey = (hostname) => `host:${hostname}`;

const found = rowsOf(siteBySlugSql(slug))[0];
if (!found) {
  process.stderr.write(`no site with the address ${slug}\n`);
  process.exit(1);
}
const environment = remote ? 'remote' : 'local';
process.stdout.write(`site ${found.id} (${slug}) on ${environment}\n`);

const suspended = found.suspended_at !== null;
if (action === 'restore' && !suspended) {
  process.stdout.write('not suspended, nothing to restore\n');
  process.exit(0);
}

const hostnames = [
  `${slug}.${SITE_DOMAIN}`,
  ...rowsOf(activeHostnamesSql(found.id)).map((row) => row.hostname),
];
const setHosts = () => {
  for (const hostname of hostnames) {
    const key = hostKey(hostname);
    if (action === 'suspend') {
      wrangler('kv', 'key', 'delete', key, '--binding', 'SITE_HOSTS', ...target);
    } else {
      wrangler('kv', 'key', 'put', key, found.id, '--binding', 'SITE_HOSTS', ...target);
    }
  }
};
const setFlag = () => rowsOf(suspensionSql(found.id, action === 'suspend' ? Date.now() : null));

if (action === 'suspend') {
  setFlag();
  setHosts();
} else {
  setHosts();
  setFlag();
}
process.stdout.write(`${action} done, ${String(hostnames.length)} host key(s) updated\n`);
