# Changelog

All notable changes to this project are documented here. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

- Monorepo with pnpm workspaces and Turborepo.
- Strict TypeScript base config, ESLint (type-aware, SonarJS) and Prettier.
- CI on GitHub Actions: format, lint, typecheck, test and build.
- Code health checks in CI: dead code (`knip`), copied code (`jscpd`) and architecture rules (`dependency-cruiser`).
- `studio` and `sites` Workers with React Router, D1, R2 and KV bindings, validated env and a `/_health` route.
- `worker-kit` package with the Worker code shared by both apps and the CPU budget test helper.
- `schema` package: site JSON v1 with strict validation, the version check runner and an example site.
- `db` package: sites, slugs, drafts and versions on D1 with owner-scoped repositories, slug change rules and the first migration.
