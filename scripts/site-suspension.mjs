import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import process from 'node:process';

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SITE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const SITE_DOMAIN = 'plovatto.dev';
const ACTIONS = ['suspend', 'restore'];
const USAGE = 'usage: node scripts/site-suspension.mjs <suspend|restore> <slug> [--remote]';

const [action, slug, flag] = process.argv.slice(2);
if (
  !ACTIONS.includes(action) ||
  !SLUG.test(slug ?? '') ||
  ![undefined, '--remote'].includes(flag)
) {
  process.stderr.write(`${USAGE}\n`);
  process.exit(2);
}
const target = flag === '--remote' ? '--remote' : '--local';
const hostKey = `host:${slug}.${SITE_DOMAIN}`;

const studio = path.resolve('apps', 'studio');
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

const sql = (command) =>
  wrangler('d1', 'execute', 'marea-studio', target, '--json', `--command=${command}`);

const found = JSON.parse(sql(`select id from sites where slug = '${slug}'`))[0]?.results[0];
if (!found || !SITE_ID.test(found.id)) {
  process.stderr.write(`no site with the address ${slug}\n`);
  process.exit(1);
}

if (action === 'suspend') {
  sql(
    `update sites set suspended_at = ${Date.now()} where id = '${found.id}' and suspended_at is null`,
  );
  wrangler('kv', 'key', 'delete', hostKey, '--binding', 'SITE_HOSTS', target);
} else {
  sql(`update sites set suspended_at = null where id = '${found.id}'`);
  wrangler('kv', 'key', 'put', hostKey, found.id, '--binding', 'SITE_HOSTS', target);
}
process.stdout.write(`${action} done for ${slug}\n`);
