# Changelog

All notable changes to this project are documented here. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

- Monorepo with pnpm workspaces and Turborepo.
- Strict TypeScript base config, ESLint (type-aware, SonarJS) and Prettier.
- CI on GitHub Actions: format, lint, typecheck, test and build.
- Code health checks in CI: dead code (`knip`), copied code (`jscpd`) and architecture rules (`dependency-cruiser`).
