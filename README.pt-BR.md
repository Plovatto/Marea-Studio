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
| `pnpm e2e` | Aplica as migrações locais do D1, sobe os dois apps e roda os testes Playwright de `e2e/` (pare o `pnpm dev` antes; precisa do `apps/studio/.dev.vars` e, uma vez, de `pnpm --filter @marea/e2e exec playwright install chromium`) |

## Publicação em produção

Todo merge na `main` publica pelo CI, depois de todas as checagens, no environment `production` do GitHub: primeiro as migrações do D1, depois o `sites`, depois o `studio` e, por fim, um teste de fumaça: saúde dos dois, a página de login e um site de teste em `smoke-test.plovatto.dev`. Se a publicação ou o teste falhar, os dois Workers voltam à versão anterior e o job falha; as migrações não são revertidas.

As migrações rodam enquanto o código anterior ainda está no ar, então precisam ser compatíveis com ele: primeiro adicionar, remover só em uma versão posterior.

Configuração feita uma vez:

1. Environment `production` com os secrets `CLOUDFLARE_API_TOKEN` (Workers Scripts, D1, Workers KV e R2: editar; Workers Routes na zona: editar) e `CLOUDFLARE_ACCOUNT_ID`.
2. DNS: um registro `AAAA` com proxy, nome `*`, valor `100::`.
3. Antes da primeira publicação, defina cada secret do `studio` com `pnpm --filter @marea/studio exec wrangler secret put <NOME>`: `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `RESEND_API_KEY`, `EMAIL_FROM`, `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`. O `sites` não tem secrets. Os Workers recusam qualquer variável que não conheçam.

## Organização do repositório

- `apps/` — Workers (`studio` editor, `sites` sites publicados)
- `packages/` — código compartilhado (schema, banco, blocos, i18n, UI)
- `e2e/` — testes de ponta a ponta (Playwright) nos dois apps
