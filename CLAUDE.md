# Anota

Sistema pessoal de tarefas: web fino + app iOS offline-first + API Hono no Cloudflare Workers com D1 (SQLite). O plano completo e as decisões estão em `PLAN.md`; leia antes de mexer na arquitetura.

## Estado atual
- Fase 0 (design). Nenhum código de produto até o usuário aprovar o design web.
- Mockups estáticos em `design/r1/`: abrir `design/r1/index.html` no navegador; `#papel`, `#tinta` e `#vidro` trocam o tema.

## Comandos (previstos; ainda não existem)
- `pnpm lint`, `pnpm typecheck`, `pnpm test` (API + parser), `pnpm test:e2e` (Playwright).
- iOS: `xcodebuild test` no workspace de `apps/ios`.

## Regras
- **Regressão:** todo bug recebe primeiro um teste que falha, depois a correção; o teste fica no projeto. Commit no formato `fix: … (regressão)`.
- **Segredos:** `.env*`, `.dev.vars` e `.wrangler/` ficam fora do git. O token só existe em `wrangler secret` e no Keychain do iPhone.
- Repo público: nenhum dado pessoal nos fixtures de teste.
- Responder em português.

## Layout previsto
`apps/server` (Hono + D1), `apps/web` (Vite + React + Tailwind + shadcn/ui), `apps/ios` (SwiftUI + GRDB), `packages/shared` (Zod + parser pt-BR).
