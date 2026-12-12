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

## Repository layout

- `apps/` — Workers (`studio` editor, `sites` published sites)
- `packages/` — shared code (schema, database, blocks, i18n, UI)
