# Marea Studio

[Português (Brasil)](README.pt-BR.md)

Landing page builder for non-technical people, part of the Marea product family. Each site is a validated JSON document edited visually and published on Cloudflare Workers.

## Requirements

- Node.js (version in `.nvmrc`)
- pnpm (version in `package.json` → `packageManager`; `corepack enable` installs it)

## Getting started

```sh
pnpm install
```

## Scripts

| Script | What it does |
|---|---|
| `pnpm dev` | Runs `studio` (port 5173) and `sites` (port 5174) locally |
| `pnpm build` | Builds every workspace |
| `pnpm typecheck` | Type-checks every workspace |
| `pnpm test` | Runs the tests of every workspace |
| `pnpm lint` | ESLint with type-aware and SonarJS rules |
| `pnpm format` / `pnpm format:check` | Prettier write / check |
| `pnpm check:dead` / `pnpm check:dupes` | Dead code (knip), copied code (jscpd) |
| `pnpm check:arch` | Architecture rules (dependency-cruiser) |
| `pnpm i18n:check` | Every catalog is complete in its enabled locales |
| `pnpm e2e` | Applies the local D1 migrations, starts both apps and runs the Playwright tests in `e2e/` (stop `pnpm dev` first; needs `apps/studio/.dev.vars` and `pnpm --filter @marea/e2e exec playwright install chromium` once) |

## Deployment

Every merge to `main` deploys from CI, after all checks pass, through the GitHub environment `production`: D1 migrations first, then `sites`, then `studio`, then a smoke test: health of both, the sign-in page and a test site at `smoke-test.plovatto.dev`. If the deploy or the smoke test fails, both Workers are rolled back and the job fails; migrations are not reverted.

Migrations run while the previous code is still live, so they must stay compatible with it: add first, remove in a later release.

One-time setup:

1. Environment `production` with the secrets `CLOUDFLARE_API_TOKEN` (Workers Scripts, D1, Workers KV and R2: edit; Workers Routes on the zone: edit) and `CLOUDFLARE_ACCOUNT_ID`.
2. DNS: a proxied `AAAA` record, name `*`, value `100::`.
3. Before the first deploy, set each `studio` secret with `pnpm --filter @marea/studio exec wrangler secret put <NAME>`: `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `RESEND_API_KEY`, `EMAIL_FROM`, `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`. `sites` has no secrets. The Workers reject any variable they do not know.

## Repository layout

- `apps/` — Workers (`studio` editor, `sites` published sites)
- `packages/` — shared code (schema, database, blocks, i18n, UI)
- `e2e/` — end-to-end tests (Playwright) across both apps
