# Marea Studio

[English](README.md)

Criador de landing pages para quem não é da área técnica, parte da família de produtos Marea. Cada site é um documento JSON validado, editado visualmente e publicado no Cloudflare Workers.

## Requisitos

- Node.js (versão no `.nvmrc`)
- pnpm (versão no `package.json` → `packageManager`; `corepack enable` instala)

## Primeiros passos

```sh
pnpm install
```

## Scripts

| Script | O que faz |
|---|---|
| `pnpm dev` | Roda `studio` (porta 5173) e `sites` (porta 5174) localmente |
| `pnpm build` | Gera o build de todos os workspaces |
| `pnpm typecheck` | Confere os tipos de todos os workspaces |
| `pnpm test` | Roda os testes de todos os workspaces |
| `pnpm lint` | ESLint com regras de tipos e SonarJS |
| `pnpm format` / `pnpm format:check` | Prettier: formata / confere |
| `pnpm check:dead` / `pnpm check:dupes` | Código morto (knip), código copiado (jscpd) |
| `pnpm check:arch` | Regras de arquitetura (dependency-cruiser) |
| `pnpm i18n:check` | Todo catálogo está completo nos idiomas habilitados |

## Organização do repositório

- `apps/` — Workers (`studio` editor, `sites` sites publicados)
- `packages/` — código compartilhado (schema, banco, blocos, i18n, UI)
