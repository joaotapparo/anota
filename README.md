# Anota

Sistema pessoal de tarefas, hábitos e água: web fino, app iOS offline-first e API no Cloudflare Workers com D1 (SQLite). O plano completo está em [`PLAN.md`](PLAN.md).

O web segue a direção Sprawl ([`design/r11`](design/r11)): Início em grade, Tarefas com a ficha de foco, Corpo com água e hábitos, e Dinheiro com saldo por conta, metas e recorrentes. As teclas `1` a `4` trocam de tela.

## Web

A abertura de TV fora do ar e o Início em grade, com a próxima tarefa em destaque:

![Abertura e Início](design/gifs/web-abertura-inicio.gif)

| Tarefas: selecionar, abrir a ficha e concluir | Captura com o parser ao vivo |
|---|---|
| ![Tarefas](design/gifs/web-tarefas.gif) | ![Captura](design/gifs/web-captura.gif) |

| Corpo: água na cápsula de vidro e hábitos | Dinheiro: lançar uma despesa |
|---|---|
| ![Corpo](design/gifs/web-corpo.gif) | ![Dinheiro](design/gifs/web-dinheiro.gif) |

Nos GIFs, a tecla `n` abre a captura e a tecla `l` abre o lançamento.

## Design do iOS

**Versão interativa:** [joaotapparo.github.io/anota/r11/ios](https://joaotapparo.github.io/anota/r11/ios/). Ela funciona no navegador do computador ou do celular: toque em tudo, arraste a folha de lançamentos do Dinheiro e abra a captura com o botão laranja. O código está em [`design/r11/ios`](design/r11/ios), e as outras versões estão em [joaotapparo.github.io/anota](https://joaotapparo.github.io/anota/).

| Hoje: concluir uma tarefa e capturar | Água: beber um copo · Dinheiro: lançar e arrastar a folha |
|---|---|
| ![Hoje](design/gifs/ios-hoje.gif) | ![Água e Dinheiro](design/gifs/ios-agua-dinheiro.gif) |

A direção anterior do iPhone, a Console com widgets, Siri e modo offline, continua em [`design/ios`](design/ios).

## Design

Todas as versões de design continuam guardadas em [`design/`](design) como referência. Nenhuma é apagada quando uma nova substitui a outra. Para ver uma versão renderizada, baixe a pasta e abra o `index.html` com duplo clique (as fontes vêm da internet).

| Pasta | Nome | O que é | Situação |
|---|---|---|---|
| [`design/r11`](design/r11) | Sprawl | A direção nova: papel contra preto, mono técnica, fonte de pontos e abertura de TV fora do ar. Quatro telas web (Início em grade, Tarefas, Corpo e Dinheiro), três telas de iPhone e a marca. Tudo o que flutua usa um material só, o console; o vidro líquido fica só na cápsula de água. A versão anterior do Início está em [`design/r11/web-split`](design/r11/web-split). | **Aprovado, no web** |
| [`design/r11/marca.html`](design/r11/marca.html) | Marca | A estrela de quatro pontas, desenhada em 3D a cada quadro: balança, segue o mouse, gira no clique e brilha quando pega a luz. Tem ícones, favicon, assinaturas e uma versão em pontos para a abertura. | **Em revisão** |
| [`design/r10`](design/r10) | Nove estilos de Início | Nove direções (A a I) para a tela Início, que deram origem à r11. | Referência |
| [`design/lo`](design/lo) | Layouts | Dois estudos de layout: painel de controle (A) e estações (C). | Referência |
| [`design/ios`](design/ios) | iOS e widgets | A direção Console no iPhone: Hoje, captura, triagem, foco, áreas, ajustes com modo offline, widgets da tela de início e da bloqueada e Siri. Um estado só para todas as telas. | Referência |
| [`design/r5`](design/r5) | Console com palco de foco | O Console com um bloco de foco em tipo grande e o relógio de dígitos que rolam. Tem seis paletas. | Referência; substituída pela r11 |
| [`design/r2`](design/r2) | Console | Terminal de operações: abas, linha de comando, trilho do dia e console de log. | Referência |
| [`design/r3`](design/r3) | Palco | Tela dividida: relógio gigante e tarefa em foco à esquerda, lista à direita. | Referência |
| [`design/r4`](design/r4) | Painel | Quadro de partidas em que cada letra é uma palheta mecânica. | Experimentado e deixado de lado |
| [`design/r1`](design/r1) | Papel, Tinta e Vidro | As três primeiras direções, com troca de tema no rodapé. | Referência |

Teclas nos mockups: `N` captura, `↑`/`↓` navegam, `Enter` conclui. No r5 as teclas `1` a `6` trocam a paleta. Na r11, `1` a `4` trocam de tela, e `?sem-abertura` no endereço pula a abertura.

O que os mockups compartilham (dados, vistas, parser pt-BR e captura) fica em [`design/comum/nucleo.js`](design/comum/nucleo.js).

## Testes de regressão do design

```sh
node design/verificar.mjs            # todos os mockups
node design/verificar.mjs console    # só os cujo nome começa com "console"
node design/verificar.mjs ios        # só o mockup do iOS
node design/gravar-gifs.mjs          # regrava os GIFs do README (precisa do ffmpeg)
```

Precisa do Google Chrome instalado. Não tem dependências.

## Desenvolvimento

Precisa de Node 22 ou mais novo e do pnpm.

```sh
pnpm install
pnpm lint        # estilo, em todos os pacotes
pnpm typecheck   # tipos, em todos os pacotes
pnpm test        # testes da API e do código compartilhado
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

O código vive em `apps/` e `packages/`. A integração contínua roda tudo isso, mais a regressão do design, a cada push.
