# Anota

Sistema pessoal de tarefas: web fino + app iOS offline-first + API Hono no Cloudflare Workers com D1 (SQLite). O plano completo e as decisões estão em `PLAN.md`; leia antes de mexer na arquitetura.

## Estado atual
- Fase 0 (design). Nenhum código de produto até o usuário aprovar o design web.
- Três direções em avaliação, todas industriais, minimal, cyberpunk e animadas: `design/r2/` (Console), `design/r3/` (Palco) e `design/r4/` (Painel). A Rodada 1 (`design/r1/`) ficou para trás.
- Abrir `design/r2/index.html`, `design/r3/index.html` ou `design/r4/index.html` no navegador. Teclas: `N` captura, `↑`/`↓` navegam, `Enter` conclui. Tema: `1`/`2`/`3` no Console, `I` no Palco, `1`/`2` no Painel.
- O que os três compartilham (dados, vistas, parser, captura) fica em `design/comum/nucleo.js`.

## Comandos
- `node design/verificar.mjs [nomes...]` — a mesma bateria de testes para cada mockup, no Chrome headless e sem dependências (ex.: `node design/verificar.mjs Palco Painel`). Rodar após qualquer mudança em `design/`.
- Previstos, ainda não existem: `pnpm lint`, `pnpm typecheck`, `pnpm test` (API + parser), `pnpm test:e2e` (Playwright).
- iOS: `xcodebuild test` no workspace de `apps/ios`.

## Regras
- **Regressão:** todo bug recebe primeiro um teste que falha, depois a correção; o teste fica no projeto. Commit no formato `fix: … (regressão)`.
- **Segredos:** `.env*`, `.dev.vars` e `.wrangler/` ficam fora do git. O token só existe em `wrangler secret` e no Keychain do iPhone.
- Repo público: nenhum dado pessoal nos fixtures de teste.
- Responder em português.

## Layout previsto
`apps/server` (Hono + D1), `apps/web` (Vite + React + Tailwind + shadcn/ui), `apps/ios` (SwiftUI + GRDB), `packages/shared` (Zod + parser pt-BR).
