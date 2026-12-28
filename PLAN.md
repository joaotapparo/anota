# Anota — plano do projeto

Sistema pessoal de tarefas com captura em uma inbox única, triagem em áreas, lista Hoje como centro e projetos para metas. Dono e único usuário: João. Plano aprovado em 17/12/2026.

## Decisões fechadas

| Tema | Decisão |
|---|---|
| Servidor | Hono no Cloudflare Workers + D1 (SQLite), plano gratuito |
| Segurança | Token estático de 256 bits; sem cifragem de ponta a ponta |
| Web | Vite + React + Tailwind + TanStack Query + shadcn/ui; estáticos servidos pelo mesmo Worker |
| iOS | Nativo SwiftUI, iOS 26+, GRDB local, widgets e Siri |
| Lista Hoje | Vence hoje ou está atrasada, mais pin manual |
| Sync | Servidor é a fonte da verdade; pull por watermark + push em lote com LWW |
| Alexa | Última fase; o endpoint é o próprio Worker (sem Lambda nem AWS) |
| Custo | R$ 0; opcional US$ 99/ano de conta de desenvolvedor Apple |
| Repo | `joaotapparo/anota`, público, branch `main` |

## Arquitetura

```
iPhone (SwiftUI + GRDB, offline)  ─┐
Web (React, estático no Worker) ──┼──► Worker Hono ──► D1 (SQLite)
Alexa (Fase 6) ───────────────────┘      *.workers.dev, token 256 bits
```

```
apps/
  server/     → Hono no Cloudflare Workers + D1 (API REST)
  web/        → Vite + React + Tailwind (cliente fino, online-first)
  ios/        → Xcode: app SwiftUI + WidgetKit extension
packages/
  shared/     → Schemas Zod + tipos + parser de datas pt-BR
design/       → mockups estáticos aprovados antes do código
```

- **IDs:** UUIDv7 gerados pelo cliente (ordenáveis por tempo).
- **Desenvolvimento local:** `wrangler dev` sobe o Worker e um D1 local no Mac. A conta Cloudflare só é necessária na Fase 5.

## Modelo de dados (SQLite)

- `areas`: id, name, sort. Seed: Trabalho, Pessoal, Compras, Aprendizado.
- `projects`: id, name, area_id?, notes, archived. Seed: "Metas 2026".
- `tasks`: id, title, notes, area_id?, project_id?, inbox (default 1), pinned, due_at?, recurrence? (`daily`, `weekly:SUN`, `monthly:31`), series_id?, series_idx?, status (`open|done`), completed_at?, created_at, updated_at, deleted_at?.
- Todo registro tem `updated_at` e soft delete (`deleted_at`).
- Quando a tarefa está em um projeto sem área própria, a área é a do projeto.
- **Hoje** = aberta e (com pin ou com `due_at` anterior ao fim do dia de hoje em America/Sao_Paulo). Atrasadas aparecem primeiro.
- Concluir uma tarefa recorrente cria a próxima ocorrência a partir do `due_at` atual. Índice único parcial em `(series_id, series_idx)` garante que a ocorrência nasça uma só vez, mesmo offline.
- Seed da recorrência: "Revisão semanal" (`weekly:SUN`).

## API (REST, JSON, bearer token)

- `POST /v1/tasks` · `PATCH /v1/tasks/:id` · `DELETE /v1/tasks/:id` · `POST /v1/tasks/:id/complete` · `POST /v1/tasks/:id/reopen`
- `GET /v1/tasks?view=inbox|today|area:<id>|project:<id>` (`today` aceita `tz`, offset em minutos; padrão `-180`)
- `GET/POST/PATCH /v1/areas` e `/v1/projects`, mais `DELETE /v1/areas/:id` e `DELETE /v1/projects/:id`
- `GET /v1/sync?since=<ISO>` e `POST /v1/sync`
- `GET /v1/meta` → versão do schema
- Toda exclusão é lógica (`deleted_at`).

## Decisões da Fase 1 (implementação, 17/12/2026)

- **Ids das ocorrências:** o id da ocorrência N de uma série é determinístico, derivado de `series_id` e `series_idx` (`idOcorrencia` em `packages/shared`). Assim a ocorrência criada offline no iPhone e a criada pelo servidor têm o mesmo id, e o push converge sem duplicar. O índice único parcial continua de resguardo.
- **Parser:** "hoje", com ou sem hora, sai da inbox; qualquer outra data fica na inbox. Data sem hora vira `due_at` na meia-noite local. Uma hora sozinha com `h` ("9h") significa hoje. Fixtures compartilhadas em `packages/shared/fixtures/`.
- **Fuso:** `tz` é o offset em minutos no estilo ISO (-180 em São Paulo), enviado pelo cliente nas rotas que dependem do dia.
- **Área efetiva:** lida na hora da consulta (`COALESCE(t.area_id, project.area_id)`); nada é copiado na escrita. As vistas de área e de projeto não filtram por inbox.
- **Sem chaves estrangeiras:** o sync offline-first não pode travar por referência pendente. Quem apaga uma área ou projeto limpa as referências das tarefas vivas e adianta o `updated_at` delas.
- **Sync:** o pull devolve `cursor` (agora do servidor menos 5 segundos de sobreposição) para ser o próximo `since`. O push aceita coleções ausentes, aplica LWW estrito por `updated_at` num único `batch()` e gera a próxima ocorrência de uma recorrente que chega concluída, se ainda não existir.
- **Rate limit:** em memória por isolate, 20 falhas em 60 segundos por IP; é melhor esforço, não é garantia. A comparação do token é em tempo constante. Um teste percorre todas as rotas montadas e exige 401 sem token.
- **Schema:** `/v1/meta` devolve uma constante; um teste confere que ela é igual ao número de linhas de `d1_migrations`.

## Decisões da Fase 2 (implementação, 17/12/2026)

- O Worker serve os estáticos do web (`assets` com `not_found_handling: single-page-application`); só `/v1/*` passa pelo código. A rota `GET /` de teste saiu.
- O token fica no `localStorage` do navegador; um 401 devolve para a tela de acesso.
- O estado vem de `GET /v1/sync` com o cursor guardado no cache do TanStack Query, refeito a cada 30 s e depois de cada escrita.
- O parser devolve também `com_hora` e `expressao` (início e fim do trecho de data), usados para destacar a data enquanto se digita.
- Atalho `n` foca a captura só quando o foco não está num campo; com o campo focado, `n` é texto.

## Decisões da Fase 3 (implementação, 17/12/2026)

- **Estrutura:** `apps/ios/AnotaKit` é um pacote Swift (iOS 26 e macOS 26) com tempo, parser, UUIDv7, recorrência, modelos, banco GRDB, repositório e `SyncEngine`; roda com `swift test` no Mac. O app SwiftUI fica em `apps/ios/App` e o projeto Xcode é gerado pelo xcodegen.
- **Paridade:** os testes Swift leem as mesmas fixtures do TypeScript (`captura.json` e `ocorrencias.json`).
- **Fila local:** a tabela `pendentes` guarda tipo, id e o `updated_at` enviado; a linha só sai da fila se não mudou durante o envio.
- **Ciclo do sync:** `meta` (recusa schema diferente) → push do que está na fila → pull desde o cursor com LWW. Roda depois de cada ação (com 0,7 s de espera), a cada 30 s, ao voltar para o app e quando a rede volta (`NWPathMonitor`).
- **Recorrência offline:** concluir gera a próxima ocorrência localmente com `idOcorrencia`, o mesmo id que o servidor geraria.
- **Gestos:** `swipeActions` nativo do `List` (→ conclui, ← adia; na inbox, ← mostra as áreas), mais acessível que um arrasto próprio.
- **Paleta:** maré por padrão, com as seis do design nos Ajustes.
- **Fora desta fase:** widgets, App Intent da Siri e notificações locais ficam para a Fase 4.

## Decisões da Fase 4 (implementação, 18/12/2026)

- **App Group:** `group.com.joaotapparo.anota`. O banco saiu de Application Support para o contêiner do grupo (movido uma vez na abertura, com o WAL), e o app, o widget e a Siri abrem o mesmo `DatabasePool` (`Compartilhado.banco()`). O pool suspende o banco quando o app vai para segundo plano, para o iOS não matar o processo por causa da trava.
- **Conta gratuita:** o `xcodebuild` não registra o App Group na Apple; isso foi feito uma vez no Xcode (Signing & Capabilities). O id do time fica em `apps/ios/Config/Local.xcconfig`, fora do git.
- **Widgets:** "Hoje" (pequeno na variante A, número; médio e grande com caixa que conclui via `ConcluirTarefa`), "Próxima tarefa" (tela bloqueada: circular, retangular e em linha, monocromáticos) e "Inbox" (circular). A paleta vem das preferências do grupo. A linha do tempo renova à meia-noite, na próxima hora marcada ou a cada 30 min, e o app pede recarga sempre que o painel muda.
- **Conclusão pelo widget:** grava local e entra na fila; o push acontece quando o app roda.
- **Siri:** App Intent `AnotarTarefa` com as frases "Anotar no Anota", "Anota no Anota", "Nova tarefa no Anota" e "Anota, anota". Uma frase de atalho não pode carregar texto livre, então a Siri pergunta "O que anotar?". O texto passa pelo parser, e a intent tenta um sync de até 4 s.
- **Lembretes:** `Lembretes.planejar` (no `AnotaKit`, testado) gera o resumo das 9h para os próximos 7 dias e um aviso no horário de cada tarefa com hora, limitado aos 60 mais próximos. O app reagenda tudo a cada mudança no painel. Os dois tipos podem ser desligados nos Ajustes.
- **Vitrine:** `-anota-vitrine` desenha os widgets dentro do app com os dados reais, para conferir o visual e testar a caixa de concluir no simulador.

## Fase 7 — superapp por módulos (decisão de 18/12/2026)

O Anota deixa de ser só tarefas e vira o painel da vida, crescido um módulo por vez dentro deste repositório. O repositório pode ser renomeado quando o escopo mudar de fato; o histórico continua. O `finance-tracker` fica ativo até o módulo de finanças atingir o mesmo ponto, e aí é arquivado.

### Fora desta fase

- Humor e energia: não serão feitos.
- Sono pelo Apple Watch (HealthKit): ideia guardada, sem prioridade.

### Modelo

- Um banco só (o D1 atual), uma tabela por assunto. Nada de tabela genérica com JSON: as colunas dão validação e consultas de graça, e o sync offline precisa de campos com tipo.
- `areas` é o eixo comum: todo módulo pode apontar para uma área, e é isso que o painel semanal usa para juntar tudo.
- Cada módulo lê só as próprias tabelas e não conhece os outros.
- Toda tabela nova carrega `created_at`, `updated_at` e `deleted_at`, como as atuais.

| Módulo | Tabelas | Estado |
|---|---|---|
| Tarefas | `tasks`, `areas`, `projects` | pronto |
| Hábitos | `habits`, `habit_checks` | pronto no servidor e no web; iOS no código |
| Registros (água, medidas, médico) | `registros` | água pronta no servidor e no web; iOS falta |
| Semana (painel) | só leitura | não começado |
| Finanças | `accounts`, `categories`, `transactions`, `budgets`, `recurring_transactions`, `balance_adjustments` | servidor, web e iPhone publicados em 24/12/2026; importação conferida em produção |

### Hábitos

- `habits`: id, title, notes, area_id?, `frequency` (`daily`, `weekly:MON,WED,FRI`, `interval:3`), archived, timestamps.
- `habit_checks`: id, habit_id, `day` (`YYYY-MM-DD` local), timestamps. Única por `(habit_id, day)`.
- Marcar é criar o check; desmarcar é apagar em cascata (soft delete). O cliente offline cria e apaga a linha sozinho e o sync leva.
- A lista do dia mostra o hábito se a frequência cai naquele dia da semana, ou se fazem N dias desde o último check.

### Sync genérico

- `sync.ts` passa a ter uma lista de tabelas sincronizáveis (tabela, colunas, conversões JSON ↔ linha). O pull e o push montam as consultas a partir dela.
- Módulo novo entra adicionando suas tabelas na lista, aqui e no `AnotaKit`.
- As tabelas novas são opcionais no push (`default([])`), para o app iOS já instalado continuar sincronizando até ser atualizado.
- `SCHEMA_VERSAO` é o número de migrações e subiu para 2. O iOS recusa o sync se a versão for diferente da dele, então o passo 7a só vai para produção junto com o 7b (iOS atualizado). Até lá, o deploy é na mão a partir da versão publicada em 18/12, não de `main`.

### Interface

- A identidade do Console fica: linha de comando, ficha de foco, abas. O que muda é a navegação, que passa a escolher primeiro o módulo (tarefas, hábitos, semana, dinheiro) e depois as áreas dentro dele.
- Cada tela nova nasce como mockup em `design/` e só vira código depois do OK do usuário.
- Em 20/12/2026 o usuário escolheu a r11 (Sprawl) e pediu que ela substituísse o web inteiro. O `Console` saiu e entrou o `Sprawl.tsx`, com quatro rotas no hash (`#inicio`, `#tarefas`, `#corpo`, `#dinheiro`, teclas `1` a `4`). Captura, ficha, atalhos e triagem continuam com os mesmos componentes e seletores. Corpo junta água e hábitos. Dinheiro mostra "em breve": o servidor de finanças vem depois do iOS.
- O usuário aceitou publicar o servidor com o schema 3 junto com o web novo, sabendo que o iPhone para de sincronizar até receber a migração v3.

### Passos e verificação

| Passo | Entrega | Verificação |
|---|---|---|
| 7a | Sync genérico + hábitos no servidor (migration, endpoints) | `pnpm test`; o pull devolve hábitos e checks |
| 7b | `AnotaKit`: tabelas de hábitos e sync | `swift test`; hábito marcado offline chega ao servidor |
| 7c | Mockup da tela de hábitos no web | OK do usuário |
| 7d | Hábitos no web e no iOS, com widget | Playwright e `xcodebuild test` |
| 7e | Semana: mockup, depois painel | OK do usuário |
| 7f | Registros (água, medidas, médico) | idem hábitos |
| 7g | Finanças: importação do Postgres e módulo | saldos conferidos contra o `finance-tracker` |

### Finanças (7g, iniciado em 24/12/2026)

- Escopo aprovado: lançar e editar, saldo por conta, metas por categoria, recorrentes e ajuste de saldo. Conselho de compra, importação de extrato e holerite ficam no `finance-tracker`.
- Tabelas (migração `0004_financas.sql`, schema 4): `accounts`, `categories`, `transactions`, `budgets`, `recurring_transactions`, `balance_adjustments`. Valores em centavos inteiros (`amount_cents`); ajuste aceita sinal, o resto é positivo.
- Lógica pura e esquemas em `packages/shared/src/financas.ts`; o `SyncPushSchema` mudou para `sync.ts` para não criar import circular.
- Saldo da conta = receitas − despesas + despesas reembolsáveis já devolvidas + ajustes. No `finance-tracker` o devolvido voltava sempre à conta normal; aqui volta à conta do próprio lançamento (na importação são a mesma).
- Reembolso fica no lançamento (`reimbursable_by` texto livre, `reimbursed_on`), sem tela por enquanto. Reembolsável fica fora de saídas, categorias e metas, e o resumo soma o "a receber".
- Recorrentes: semana de segunda a domingo, `day_of_week` com 0 = domingo. O servidor gera o lançamento no cron diário (06:05 UTC) e ao pedir `/v1/financas/resumo`; o índice único `(recurring_id, recurring_period)` impede duplicata, inclusive depois de o lançamento gerado ser excluído.
- Meta é única por categoria: `PUT /v1/financas/metas/:categoria` reaproveita a linha excluída, e o push mescla por `category_id`.
- Conciliar (`POST /v1/financas/conciliar`) recebe o saldo real e grava a diferença como ajuste.
- Importação: `apps/server/scripts/importar-financas.mjs` lê o Postgres por `psql` (`FINANCAS_DATABASE_URL`) e escreve um SQL fora do repositório, com ids UUIDv7 determinísticos (rodar de novo não duplica). Conferido num D1 local: saldos e contagens iguais aos do Postgres.
- Web (24/12/2026): `Dinheiro.tsx` e `DinheiroForm.tsx` sobre a lógica pura de `dinheiroVista.ts`, que calcula saldo, resumo e extrato a partir do sync, com as mesmas regras do servidor. Ao abrir a tela, chama `/v1/financas/resumo` só para gerar as recorrentes vencidas.
- Recorrente criada ou reativada depois do vencimento do período começa no período seguinte (`inicioDaRegra`): não lança retroativo.
- Desfazer uma exclusão recria com outro id, como nas tarefas.
- O iPhone exige schema igual ao do servidor: publicar o servidor 4 só junto com o `AnotaKit` v4 instalado.

## Regras de sync

- `updated_at` é monotônico: `max(cliente, anterior + 1 ms)`.
- O pull usa `>=` e o cliente faz upsert idempotente.
- Tombstones nunca são purgados.
- O push aplica tudo em um `batch()` transacional (conta como uma consulta no limite do plano gratuito).
- O cliente recusa o sync se a versão do schema do `/v1/meta` for incompatível.
- Fuso: `America/Sao_Paulo` em código (o cliente envia o offset).

## Parser pt-BR

- Em `packages/shared`, TypeScript puro sem APIs de Node.
- Aceita hoje, amanhã, depois de amanhã, dia da semana, "Nh" e "N:00". Ex.: "comprar café amanhã 9h" → `{ title: "comprar café", due_at: <amanhã 09:00> }`.
- O iOS executa o mesmo pacote via JavaScriptCore. Fixtures compartilhadas garantem paridade entre web, servidor e iOS.

## Segurança

- Auth em uma única camada, antes de qualquer rota, com teste automatizado tentando cada endpoint sem token.
- Rate limit nas falhas de auth.
- 2FA obrigatório na conta Cloudflare.
- Export mensal do banco para o Mac.
- Token fora de logs e do repositório.

## iOS

- SwiftUI + GRDB com o schema espelhado do servidor e migrações numeradas.
- `SyncEngine`: pull incremental por watermark + fila local de push (offline-first).
- Tela de setup com URL e token no Keychain.
- Widgets: lock screen (próximas de hoje) e home screen interativa (marcar feito). Leem o banco via App Group.
- App Intent "Anotar tarefa" para Siri e Atalhos.
- Notificações locais: lembrete diário 9h e lembrete no `due_at`. O iOS mantém 64 pendentes, então a cada sync são reagendadas as ~60 próximas.
- O sync em background é limitado pelo iOS: a alteração feita no widget é local na hora e converge quando o app roda.

## Fases e verificação

| Fase | Entrega | Verificação |
|---|---|---|
| 0 | Design em HTML estático | OK do usuário em cada rodada |
| 1 | API no Workers + D1 | `pnpm test` contra D1 real; curl cria → lista → conclui recorrente e vê a próxima ocorrência |
| 2 | Web | Playwright ponta a ponta: captura → triagem → Hoje |
| 3 | iOS core | `xcodebuild test` + Simulator em modo avião: capturar, concluir, reconectar e sincronizar |
| 4 | Widgets e Siri | Widget mostra e marca feito; "Ei Siri, anota comprar café" |
| 5 | Deploy | `wrangler deploy`; repetir o fluxo fora de casa por LTE |
| 6 | Alexa | Código e testes na rodada 14; falta criar a skill no console da Amazon |
| 7 | Superapp por módulos: hábitos, semana, registros, finanças | Um passo por vez, com a verificação da seção da Fase 7 |

Ordem dos gates: o servidor e o web só começam após o OK do design web; o iOS só vira código após o OK do design de iOS e widgets.

## Design

- Mockups estáticos, sem build, abertos com duplo clique. Tema trocado por variáveis CSS sobre o mesmo layout.
- Rodada 1: três direções para Hoje no desktop (Papel, Tinta, Vidro).
- Rodada 2: direção "Console" (industrial, minimal, cyberpunk, tudo animado), criada a partir de referências enviadas pelo usuário. Três temas: carbono, terminal e papel.
- Três direções finalistas: **Console** (`design/r2`), **Palco** (`design/r3`, tela dividida com relógio gigante e a tarefa em foco escrita em tipo grande) e **Painel** (`design/r4`, quadro de partidas em que cada letra é uma palheta mecânica).
- **Direção escolhida: Console com palco de foco** (`design/r5`). Reúne o Console inteiro com duas peças do Palco: o painel de registro virou um bloco de foco em tipo grande (com prévia ao passar o mouse) e o relógio passou a ter dígitos que rolam. O Painel foi deixado de lado.
- Seis paletas em teste no r5, trocadas pelas teclas `1` a `6`: carbono (preto e laranja), sinal (preto e vermelho `#E4002B`), navy (azul-marinho e azul-claro), maré (azul-marinho e vermelho `#E4002B`), terminal (verde neon) e papel (claro e laranja).
- Rodada 3: demais telas do web na direção aprovada e variações do quick-add.
- Rodada 4: iOS em moldura de iPhone e variantes dos widgets (`design/ios`, em avaliação). Dez telas: Hoje com gestos (→ conclui, ← adia), folha de captura sobre o teclado, inbox com triagem por gesto, foco, áreas e metas, ajustes com modo avião e fila, início com widgets pequeno (variantes número e palco), médio e grande interativos, tela bloqueada monocromática e Siri.
- Antes de banco e sync no iOS, telas SwiftUI estáticas no Simulator para um segundo OK de fidelidade.

## Testes e regressão

- Todo bug encontrado recebe primeiro um teste que falha, depois a correção; o teste fica. Commit `fix: … (regressão)`.
- API: vitest contra D1 real, por endpoint e invariantes de sync.
- Parser: fixtures compartilhadas, reutilizadas no XCTest.
- Web: Playwright ponta a ponta.
- Mockups: `node design/verificar.mjs`, que já roda hoje no Chrome headless, sem dependências.
- iOS: XCTest para SyncEngine, recorrência offline, migrações e paridade do parser.
- CI: GitHub Actions em todo push com lint, typecheck, testes e a regressão dos mockups.
- Os testes da API rodam dentro do runtime do Workers com `@cloudflare/vitest-plugin`, contra um D1 real e isolado por teste.
- Desenvolvimento híbrido: um subagente com modelo básico (`.opencode/agents/implementador.md`) implementa as unidades bem especificadas e verificáveis por teste; o agente principal faz arquitetura, sync, web e animações, e revisa tudo antes de commitar.
- Comandos: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:e2e`, `xcodebuild test`.

## Deploy (Fase 5)

1. Criar conta Cloudflare e ativar o 2FA.
2. `wrangler login` e `wrangler d1 create anota`.
3. Aplicar migrações com `wrangler d1 migrations apply`.
4. `wrangler secret put AUTH_TOKEN`.
5. `wrangler deploy`; URL final em `https://anota.<usuário>.workers.dev`.
6. Export mensal com `wrangler d1 export` para o Mac. O plano gratuito guarda 7 dias de recuperação point-in-time.

### Decisões da Fase 5 (18/12/2026)

- **Endereço:** https://anota.joaotapparo.workers.dev, que serve a API e o web. Preview URLs desligadas (`preview_urls: false`).
- **Banco:** D1 `anota` na região ENAM, com o id fixado em `wrangler.jsonc`. O id não é segredo: sem login na conta ele não dá acesso a nada.
- **Login do wrangler:** restrito às permissões `account:read`, `user:read`, `workers_scripts:write` e `d1:write`, guardado no Keychain (`wrangler login --scopes … --use-keyring`). O login padrão pede todas as permissões da conta, inclusive faturamento.
- **Token:** gerado aleatório (32 caracteres), guardado como `wrangler secret` e no Keychain do Mac (serviço `anota-producao`). Para ler: `security find-generic-password -s anota-producao -a AUTH_TOKEN -w`.
- **Deploy:** `pnpm --filter @anota/web build` e depois `wrangler deploy` em `apps/server`. Migrações novas: `wrangler d1 migrations apply anota --remote` antes do deploy.

## Limites do plano gratuito (conferidos em dez/2026)

| Recurso | Limite |
|---|---|
| Requisições | 100 mil/dia (arquivos estáticos ilimitados) |
| Linhas lidas | 5 milhões/dia |
| Linhas escritas | 100 mil/dia |
| Armazenamento | 5 GB (banco de até 500 MB) |

## Fora de escopo

- Contas múltiplas e permissões.
- Cifragem de ponta a ponta (avaliada e descartada).
- App nativo para Mac (pode ser uma extensão do iOS no futuro).

## Decisões da rodada 14

- A tarefa de uma conta nasce até 5 dias antes, com vencimento no dia da conta, criada pelo cron ou por `/v1/financas/resumo`. O id do lançamento é reservado na criação, para concluir duas vezes não lançar duas vezes.
- A previsão soma ao saldo de hoje as recorrentes que ainda não entraram no mês, inclusive as atrasadas. Gasto avulso não é estimado.
- A comparação do mês corrente vai só até o mesmo dia do mês anterior.
- Gasto falado sem conta usa a última conta usada na mesma categoria.
- Alexa: Skill ID, assinatura e 150 s de tolerância no lugar do token. A resposta sai pelas mesmas rotas da API, então as validações são as mesmas.
- O backup confere a cópia antes de guardar e só apaga arquivos `semanal-*`.

## Decisões da rodada 15
- **Sem tocar em `tasks`:** duração, lugar, tipo, passos e adiamentos ficam em `task_details`, cujo id é a série da tarefa. Assim a rotina semanal mantém os passos de uma ocorrência para a outra, e o andamento zera sozinho porque está preso a `occurrence`.
- **Pontuação fixa:** espera terminada vem primeiro, depois prazo e atraso, fixada, rotina vencida, vezes adiada e idade, menos um pouco pela duração. Mesma fixture (`plano.json`) no TypeScript e no Swift.
- **Adiar conta uma vez por dia**, para que três toques seguidos em "não agora" não virem três adiamentos.
- **Terminar não é sempre concluir:** uma sessão conta e volta amanhã; um passo de 10 minutos feito mantém a tarefa aberta; "concluir tudo" existe para os dois casos.
- **"Tirar da lista"** ao fechar o dia apaga a tarefa, com desfazer. Uma tarefa que se repete só oferece "deixar", para não apagar a rotina inteira.
- **Agenda só no iPhone**, com EventKit. Google entra se a conta estiver nos Ajustes do iPhone. O web planeja sem os compromissos.
- **Cronômetro:** um bloco só, sem ciclos de pausa. O estado fica no aparelho e não sincroniza.

## Decisões da conta de valor que varia (26/12/2026)
- O valor pago viaja em `task_details`, e não num pedido próprio, porque o iPhone conclui tarefas sem rede e o sync já leva detalhes e tarefas no mesmo lote.
- A estimativa é o próprio `amount_cents` da conta, recalculado só no servidor. Os aplicativos não fazem essa conta.
- Um valor estimado nunca entra na média: sem isso, concluir pelo widget puxaria a estimativa para ela mesma.

## Decisões da carreira (r32, 27/12/2026)
- O conteúdo (fases, vagas, requisitos) vem de fora, por `scripts/importar-carreira.mjs`. O progresso (o que foi marcado) só o Anota escreve. São colunas diferentes da mesma linha, e a importação só atualiza as de conteúdo.
- Os ids nascem da chave de cada item, então importar de novo acha a mesma linha. O que sai do plano é apagado de forma suave; vaga do plano nunca é apagada.
- O plano com os nomes reais é um JSON fora do repositório, e o script recusa gravar a saída dentro de um repositório git.
- Entrevistas e semanas com a meta batida são contadas a partir das vagas e repartidas entre as fases em ordem. Não existe um segundo contador para discordar.
- Resultado que depende de terceiros pode ser trocado por esforço, com limite. Se nem o limite resolve, ou depois de 300 candidaturas sem entrevista, a troca dá lugar à revisão: repetir o que não funciona não libera a fase.
- O iPhone aceita o schema 8 e ignora as tabelas novas. A tela dele fica para outra rodada.

## Decisões das vagas dinâmicas (r33, 27/12/2026)
- Vaga entra e sai sozinha. Fixas são só as metas (`career_targets`), que ficam mesmo sem vaga aberta e criam uma tarefa quando abre uma do nível certo.
- A fonte é a API pública do freehire.me, de uso pessoal e sem chave. O pedido não leva nome, e-mail nem o nome do projeto, e os dados não são republicados.
- A busca anda em passos pequenos (25 anúncios ou 20 conferências), um a cada 20 min no cron ou em sequência pelo botão, por causa dos limites do plano grátis do Workers. `career_search` guarda onde parou.
- Erro ou fonte que não dá para conferir vira "não confirmada", nunca "fechada". Fechada só com a data que a fonte informou.
- Vaga mandada nunca some. Fechada sem envio sai depois de 30 dias, ou 120 se era do nível certo, porque a meta da semana depende dela.
- A meta da semana é o menor número entre o alvo e as vagas boas que existiam naquela semana. O alvo de 60 está em teste até 10/01/2027.
- As fases contam candidaturas em qualquer empresa (`source: "sent"`), não empresas com nome.
- A migração 0009 só mexe em tabelas que o iPhone ignora, então o schema continua 8 e o app não precisa ser reinstalado. As migrações nesse caso ficam listadas em `SO_DO_WEB`, em `meta.test.ts`.
- O Anota é o registro oficial dos envios. O `placar.py` da pasta de carreira copia as datas por `/v1/sync` e não escreve nada aqui.
