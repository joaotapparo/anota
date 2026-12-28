# Anota

Um sistema pessoal para o dia inteiro: tarefas, hábitos, água, dinheiro e carreira. Tem um web, um app de iPhone que funciona sem rede e uma API no Cloudflare Workers com D1 (SQLite).

![Início no web: concluir a próxima tarefa](design/gifs/web-inicio.gif)

**Experimente os mockups no navegador:** [web](https://joaotapparo.github.io/anota/r29/web/) · [iPhone](https://joaotapparo.github.io/anota/r30/ios/) · [todas as rodadas](https://joaotapparo.github.io/anota/)

As imagens deste README são dos mockups aprovados, com dados fictícios. O web e o app foram construídos a partir deles.

- [O que ele faz](#o-que-ele-faz)
- [Como o design chegou aqui](#como-o-design-chegou-aqui)
- [Como foi construído](#como-foi-construído)
- [Arquitetura](#arquitetura)
- [Desenvolvimento](#desenvolvimento)
- [Licença](#licença)

## O que ele faz

### Web

| Tarefas: cada área é uma engrenagem | Corpo: a água enche a garrafa |
|---|---|
| ![Tarefas](design/gifs/web-tarefas.gif) | ![Corpo](design/gifs/web-corpo.gif) |

| Dinheiro: cortar um gasto afina a torre | Previsão: o saldo dos próximos dias |
|---|---|
| ![Para onde vai](design/gifs/web-dinheiro.gif) | ![Previsão](design/fotos/r29-previsao.jpg) |

As teclas `1` a `5` trocam de tela, `n` anota e `/` busca.

### iPhone

| Anotar | Beber água | E agora? |
|---|---|---|
| ![Anotar](design/gifs/ios-anotar.gif) | ![Corpo](design/gifs/ios-corpo.gif) | ![E agora](design/gifs/ios-tarefas.gif) |

| Início | Tarefas | Corpo | Dinheiro |
|---|---|---|---|
| ![Início](design/fotos/r30-inicio.jpg) | ![Tarefas](design/fotos/r30-tarefas.jpg) | ![Corpo](design/fotos/r30-corpo.jpg) | ![Dinheiro](design/fotos/r30-dinheiro.jpg) |

### Recursos

- **Captura em português:** "pagar o boleto amanhã 9h" vira tarefa com data e hora, e o app reconhece quando o texto é um gasto.
- **Plano do dia:** no máximo três tarefas, escolhidas por regras fixas, sem IA. Quem adia a mesma tarefa em três dias precisa escolher uma saída: quebrar, marcar horário, virar decisão ou desistir.
- **Hábitos e água:** frequência, sequência e meta diária.
- **Dinheiro:** saldo por conta, metas por categoria, previsão, reembolsos e contas fixas que viram tarefa. Quando o valor varia todo mês, o app pergunta quanto veio e estima o próximo pela média dos três últimos.
- **Pomodoro:** foco e pausa com ampulheta e tomate, no web e no iPhone.
- **Carreira:** mapa de fases, vagas de uma busca diária e os estudos que abrem mais vagas. Só no web por enquanto.
- **Modo escuro:** segue o sistema ou fica fixo em claro ou escuro.
- **iPhone:** widgets, Siri, lembretes, Dynamic Island, cronômetro na tela bloqueada e uso sem rede.
- **Alexa:** o código e os testes estão prontos; falta criar a skill ([`apps/alexa`](apps/alexa/README.md)).

## Como o design chegou aqui

Quase nada começou pelo código. Cada ideia virou um mockup em HTML que abre no navegador, foi usada, criticada e refeita até a aprovação. Foram 52 mockups em 32 rodadas, da r1 à r33 (a r14 não teve mockup), e nenhum foi apagado: todos estão em [`design/`](design).

### 1. Procurar uma direção (r1 a r5, 17/12)

Três temas para a mesma tela Hoje, depois três personalidades bem diferentes. O Console ganhou e herdou do Palco o relógio e a tarefa em destaque.

| r1 · Papel, Tinta e Vidro | r2 · Console | r3 · Palco |
|---|---|---|
| ![r1](design/fotos/r1.jpg) | ![r2](design/fotos/r2.jpg) | ![r3](design/fotos/r3.jpg) |

| r4 · Painel, deixado de lado | r5 · Console com palco de foco, escolhido | iPhone na mesma direção |
|---|---|---|
| ![r4](design/fotos/r4.jpg) | ![r5](design/fotos/r5.jpg) | ![iPhone Console](design/fotos/ios.jpg) |

### 2. De lista de tarefas a sistema (r6 a r9, 18 e 19/12)

Com o Console em uso, entraram a ficha de edição (r6), os hábitos (r7), a água e o dinheiro (r8) e uma tela Início (r9). O terminal começou a ficar apertado para tanto assunto.

| r7 · hábitos | r9 · Início com todos os módulos |
|---|---|
| ![r7](design/fotos/r7.jpg) | ![r9](design/fotos/r9.jpg) |

### 3. Recomeçar o visual (r10 a r15, 20 a 24/12)

A r10 comparou nove estilos de Início. Dela nasceu a r11, Sprawl: papel contra preto, grade e a estrela como marca. A r12 completou o iPhone e trocou o laranja pelo cereja, a r13 trouxe o Dinheiro e a r15, o plano do dia. A rodada 14 foi feita direto no visual aprovado e não tem mockup.

| r10 · nove estilos | r11 · Sprawl | r13 · Dinheiro |
|---|---|---|
| ![r10](design/fotos/r10.jpg) | ![r11](design/fotos/r11.jpg) | ![r13](design/fotos/r13.jpg) |

| r11 · iPhone | r12 · as telas que faltavam | r15 · plano do dia |
|---|---|---|
| ![r11 iPhone](design/fotos/r11-ios.jpg) | ![r12 iPhone](design/fotos/r12-ios.jpg) | ![r15 iPhone](design/fotos/r15-ios.jpg) |

### 4. Achar o padrão (r16 a r28, 25/12)

As telas funcionavam, mas cada uma parecia de um sistema. A r17 tentou reorganizar tudo e foi recusada, porque jogava fora a identidade. A saída foi partir do que já agradava: a tela Corpo virou a regra (r18 a r20), e "Para onde vai", com a torre de moedas, virou a tela de referência.

A r22 deu nome ao estilo, **retrô técnico**: volume aramado, desenho técnico e design suíço, como um manual de instrumento dos anos 70 que ganhou vida. Cada tela tem uma peça só dela, desenhada a partir do dado. As rodadas seguintes testaram a navegação (cinco barras só na r25), a abertura e as janelas.

| r18 · a Corpo vira a regra | r20 · a torre de moedas |
|---|---|
| ![r18](design/fotos/r18.jpg) | ![r20](design/fotos/r20.jpg) |

| r22 · nasce o retrô técnico | r25 · em busca da navegação |
|---|---|
| ![r22](design/fotos/r22.jpg) | ![r25](design/fotos/r25.jpg) |

As lições viraram o [`DESIGN.md`](DESIGN.md), com medidas, cores, tipografia, movimento e o que não fazer. Ele é obrigatório em toda tela nova.

### 5. O visual no ar (r29 e r30, 25/12)

A r29 é o web de hoje e a r30 levou o mesmo estilo para o iPhone, com a estrela no centro da barra e no ícone do app.

| r29 · Início | r29 · Tarefas |
|---|---|
| ![r29 Início](design/fotos/r29-inicio.jpg) | ![r29 Tarefas](design/fotos/r29-tarefas.jpg) |

| r29 · Corpo | r29 · Para onde vai |
|---|---|
| ![r29 Corpo](design/fotos/r29-corpo.jpg) | ![r29 Dinheiro](design/fotos/r29-dinheiro.jpg) |

### 6. Modo escuro (r31, 26/12)

As mesmas telas, com o papel e a tinta invertidos. O app segue o modo do sistema, no web e no iPhone. O que flutua vira grafite, para se separar do fundo.

| r31 · Início | r31 · Para onde vai |
|---|---|
| ![r31 Início](design/fotos/r31-inicio.jpg) | ![r31 Dinheiro](design/fotos/r31-dinheiro.jpg) |

| r31 · iPhone, Início | r31 · iPhone, Corpo |
|---|---|
| ![r31 Início no iPhone](design/fotos/r31-ios-inicio.jpg) | ![r31 Corpo no iPhone](design/fotos/r31-ios-corpo.jpg) |

### 7. Carreira (r32, 27/12)

O plano do ano vira um mapa de fases: cada fase tem uma lista de tarefas, e só com todas marcadas o botão de concluir se abre. Os dados das fotos são inventados.

| r32 · Plano | r32 · Vagas |
|---|---|
| ![r32 Plano](design/fotos/r32-plano.jpg) | ![r32 Vagas](design/fotos/r32-vagas.jpg) |

### 8. Vagas que entram e saem (r33, 27/12)

As vagas passam a vir de uma busca diária. O fichário mostra uma por vez, e a mesa de som mostra qual estudo abre mais vagas. Os dados das fotos são inventados.

| r33 · Vagas | r33 · O que falta |
|---|---|
| ![r33 Vagas](design/fotos/r33-vagas.jpg) | ![r33 O que falta](design/fotos/r33-falta.jpg) |

Os GIFs da r11, o visual anterior, continuam em [`design/gifs/r11`](design/gifs/r11).

## Como foi construído

O projeto começou em 17/12/2026 e avança em ciclos curtos:

1. **Plano.** O [`PLAN.md`](PLAN.md) guarda a arquitetura e o motivo de cada decisão.
2. **Mockup.** HTML sem build, com dados fictícios. Só vira código depois de aprovado.
3. **Construção.** Regra de negócio com teste primeiro; depois servidor, web e iPhone.
4. **Uso real.** A etapa só termina depois de aprovada no uso de verdade, no navegador e no aparelho.
5. **Regressão.** Todo bug ganha um teste que falha antes da correção, e o teste fica.

| Data | Entrega |
|---|---|
| 17/12 | Plano, cinco rodadas de design, API com sync, web e o app de iPhone sem rede |
| 18/12 | Produção, widgets, Siri, lembretes e ficha de foco |
| 19 e 20/12 | Hábitos, água e o web na direção Sprawl |
| 22/12 | iPhone na direção nova |
| 24/12 | Dinheiro, reembolsos, compras, Alexa, backup e plano do dia |
| 25/12 | Retrô técnico no web e no iPhone, e publicação automática |
| 26/12 | Contas fixas de valor que varia, modo escuro, pomodoro, widgets novos e Dynamic Island |
| 27/12 | Carreira, com mapa de fases e vagas de uma busca diária |
| 28/12 | Versão 1.0.0 |

Do primeiro commit à [versão 1.0.0](https://github.com/joaotapparo/anota/releases/tag/v1.0.0) foram 10 dias.

O código foi escrito com o [Claude Code](https://claude.com/claude-code), com direção, decisões e aprovação humanas em cada etapa. As instruções que o agente segue estão no [`CLAUDE.md`](CLAUDE.md).

## Arquitetura

```
iPhone (SwiftUI + GRDB, sem rede) ─┐
Web (React, servido pelo Worker) ──┼──► Worker (Hono) ──► D1 (SQLite)
Alexa ─────────────────────────────┘
```

- **Sync:** o iPhone grava primeiro no banco local e põe a mudança em uma fila. Com rede, envia em lote e busca o que mudou desde a última vez. Em conflito, vale a edição mais recente.
- **Mesmas regras nos dois lados:** o parser de datas, o plano do dia e a leitura de gastos existem em TypeScript e em Swift, conferidos pelas mesmas fixtures.
- **Versão do schema:** servidor e aplicativos precisam ter a mesma. Se diferem, o sync para em vez de gravar dado errado.
- **Segurança:** um usuário, um token, guardado como segredo no Worker e no Keychain do iPhone.
- **Custo:** cabe no plano gratuito da Cloudflare.

| Pasta | O que tem |
|---|---|
| [`apps/server`](apps/server) | API em Hono, migrações do D1, backup e Alexa |
| [`apps/web`](apps/web) | React com Vite; as peças animadas ficam em `src/instrumentos` |
| [`apps/ios`](apps/ios) | `AnotaKit` (lógica, banco e sync), app em SwiftUI e widgets |
| [`packages/shared`](packages/shared) | Schemas Zod, parser em português, regras e fixtures |
| [`design`](design) | Todos os mockups, fotos, GIFs e a regressão visual |

### Testes

| Camada | Como é testada |
|---|---|
| Regras e API | Vitest, com a API dentro do runtime do Workers e um D1 real |
| Web | Playwright, da captura ao lançamento |
| iPhone | Swift Testing no `AnotaKit` e testes de interface no simulador, incluindo o caminho sem rede |
| Mockups | Chrome headless, sem dependências |

A cada push, o GitHub Actions roda lint, tipos, testes do servidor e do web e a regressão dos mockups. Os testes do iPhone rodam no Mac. Com tudo verde na `main`, o Worker é publicado; se houver migração de banco nova, a publicação é manual.

## Desenvolvimento

Precisa de Node 22 ou mais novo e do pnpm.

```sh
pnpm install
pnpm lint        # estilo, em todos os pacotes
pnpm typecheck   # tipos, em todos os pacotes
pnpm test        # testes da API, do web e do código compartilhado
pnpm test:e2e    # Playwright, com servidor e banco próprios
pnpm dev         # sobe a API local com wrangler dev
```

Na primeira vez, antes do `pnpm dev`: crie `apps/server/.dev.vars` com uma linha `AUTH_TOKEN=<token>` (o arquivo fica fora do git) e aplique as migrações no banco local com `pnpm --filter @anota/server exec wrangler d1 migrations apply anota --local`. A API sobe em `http://localhost:8787` e todas as rotas `/v1` pedem o cabeçalho `Authorization: Bearer <token>`.

### iOS

Precisa do Xcode 27 e do [xcodegen](https://github.com/yonaskolb/XcodeGen).

```sh
cd apps/ios/AnotaKit && swift test    # lógica, banco e sync, no Mac
cd apps/ios && xcodegen generate      # gera Anota.xcodeproj
apps/ios/e2e.sh                       # servidor limpo + testes no simulador, incluindo o fluxo offline
```

Para abrir no simulador já conectado ao servidor local: rode o app com os argumentos `-anota-url http://127.0.0.1:8787 -anota-token <token>`.

### Mockups

Para ver uma rodada no computador, abra o `index.html` da pasta com duplo clique. As fontes vêm da internet.

```sh
node design/verificar.mjs            # regressão de todos os mockups
node design/verificar.mjs console    # só os cujo nome começa com "console"
node design/fotografar.mjs           # refaz as fotos deste README
node design/gravar-gifs.mjs          # refaz os GIFs
```

Precisam do Google Chrome. As fotos e os GIFs também precisam do ffmpeg.

## Licença

O código está sob a licença [MIT](LICENSE). As fontes incluídas no app de iPhone (Geist, Geist Mono e Instrument Serif) têm licença própria, a SIL Open Font License.
