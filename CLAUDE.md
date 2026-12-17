# Anota

Sistema pessoal de tarefas: web fino + app iOS offline-first + API Hono no Cloudflare Workers com D1 (SQLite). O plano completo e as decisões estão em `PLAN.md`; leia antes de mexer na arquitetura.

## Estado atual
- Fase 1 (API) em andamento. Design aprovado: `design/r5/` (Console com palco de foco). As outras versões ficam em `design/` como referência.
- Ainda não existem o app web nem o app iOS.

## Comandos
- Na raiz: `pnpm lint`, `pnpm typecheck` e `pnpm test`, que valem para todos os pacotes.
- `pnpm dev` sobe a API local com `wrangler dev`.
- `node design/verificar.mjs [nomes...]` roda a regressão dos mockups; precisa do Google Chrome.

## Regras
- **Regressão:** todo bug recebe primeiro um teste que falha, depois a correção; o teste fica. Commit no formato `fix: … (regressão)`.
- **Segredos:** `.env*`, `.dev.vars` e `.wrangler/` ficam fora do git. O token só existe em `wrangler secret` e no Keychain do iPhone.
- Repo público: nenhum dado pessoal nos fixtures de teste.
- Sem comentários no código. TypeScript estrito, sem `any`.
- Responder em português.

## Divisão de trabalho (híbrido)
- **Orquestrador (agente principal):** arquitetura, motor de sync, web e animações. Escreve a especificação de cada unidade, revisa o diff, roda os comandos e commita.
- **Implementador (subagente `implementador`, modelo básico):** unidades com especificação fechada e verificação por teste, isto é, schemas, parser, consultas ao banco, endpoints e migrações. Ele não commita.
- Antes de delegar, escreva no pedido: as pastas que podem ser tocadas, os contratos de entrada e saída, os testes obrigatórios e os comandos de verificação.

## Layout
`apps/server` (Hono + D1; testes dentro do runtime do Workers com `@cloudflare/vitest-plugin`), `packages/shared` (Zod + parser pt-BR), `design/` (mockups).
