# Anota

Sistema pessoal de tarefas: web fino + app iOS offline-first + API Hono no Cloudflare Workers com D1 (SQLite). O plano completo e as decisões estão em `PLAN.md`; leia antes de mexer na arquitetura.

## Estado atual
- Fase 1 (API) implementada e coberta por testes: schemas e parser em `packages/shared`; migração, endpoints, autenticação e motor de sync em `apps/server`. Aprovada no uso real pelo web e pelo iPhone (18/12/2026).
- Design aprovado: `design/r6/` (Console com ficha de foco), que estende a r5. As outras versões ficam em `design/` como referência.
- Fase 2 (web) implementada em `apps/web` (Vite + React + TanStack Query) na direção r5, com Playwright cobrindo captura → triagem → Hoje.
- Fase 2 aprovada pelo usuário no uso real (17/12/2026).
- Design do iOS aprovado (`design/ios/`, com GIFs no README e versão interativa no GitHub Pages).
- Fase 3 (iOS core) implementada em `apps/ios`: SwiftUI + GRDB offline-first, fila de push e pull por cursor. O teste de ponta a ponta no simulador cobre offline → captura → conclusão → reconexão → servidor. Aprovada pelo usuário no iPhone real (17/12/2026).
- Fase 5 (deploy) feita em 18/12/2026: https://anota.joaotapparo.workers.dev. Detalhes em "Decisões da Fase 5" no `PLAN.md`.
- Fase 4 (widgets, Siri, lembretes) implementada e aprovada pelo usuário no iPhone (18/12/2026). Detalhes em "Decisões da Fase 4" no `PLAN.md`.

## Rodada 6: ficha de foco (18/12/2026)
- Publicada em produção e no GitHub. Clicar numa tarefa (ou navegar com ↑ ↓) abre a ficha no painel direito; passar o mouse continua sendo só prévia.
- A ficha edita título e nota e tem os chips de quando, onde, repete e fixar no hoje, além de duplicar e excluir. Atalhos com a ficha aberta: `t`, `e`, `d`, `p` e Backspace/Excluir.
- O campo escrito de quando foi trocado por um calendário de mês (`.calendario` em `Painel.tsx`) com hora opcional. Os chips continuam. O mockup `design/r6/` ainda mostra o campo escrito.
- Mudança que tira a tarefa da vista, ou mudança de destino, mostra o aviso com desfazer; as outras piscam o `✓ salvo`.
- Diferenças contra o mockup: a cópia de duplicar vai para o topo do grupo (a lista ordena por data de criação); desfazer exclusão recria com outro id (o servidor recusa id repetido); abaixo de 1180px o painel some.
- `somaMeses` preserva o dia do mês: para achar o primeiro dia, passe `1` como `diaAlvo`.

## Rodada 7: módulos e hábitos (19/12/2026)
- A Fase 7 está descrita no `PLAN.md`. Feitos: 7a (sync genérico e hábitos no servidor) e 7b (hábitos no `AnotaKit`). 7c aprovado: `design/r7/`, que estende a r6 com a barra de módulos (tarefas, hábitos) e a semana no lugar do trilho do dia.
- 7d feito no código (web, iOS e widget de hábitos), sem deploy. No web o módulo é `Habitos.tsx` sobre a lógica pura de `habitosVista.ts`; no iOS, `Telas/Habitos.swift` e `HabitosWidget`.
- 7f (só água): servidor pronto (migração `0003_registros.sql`, `/v1/registros`, `/v1/registro-metas`, sync) e publicado em 20/12. O `AnotaKit` ganhou a migração v3 e `versaoSchema = 3` em 22/12 (`Agua.swift`), e o app mostra a água no topo da aba corpo (`Telas/Agua.swift`). A meta é mesclada por `kind`: no servidor, o push faz upsert também por `kind`; no iPhone, o pull apaga a meta local de outro id.
- Rodadas 8 e 9 publicadas no repositório (mockups, sem deploy): `design/r8/` (água e dinheiro) e `design/r9/` (tela Início com painéis por módulo, segunda barra de vistas e atalho `g` + `i t h a d`). A regressão dos mockups está em 606/606. **Falta o OK do usuário no r9** antes de implementar o Início, água e dinheiro no web e no iOS. No r9 a semana do Início mostra hábitos, não o resumo em três partes pedido.
- Finanças: veja "Dinheiro (r13)". O escopo aprovado é a base: lançar e editar, saldo por conta, metas por categoria, recorrentes e ajuste de saldo.
- Para delegar ao subagente `implementador` (glm-5.3-flash): unidades pequenas, de uma etapa cada, com verificação explícita. Tarefa grande volta vazia.
- Servidor, web e app estão no schema 8. Migração nova pede deploy e instalação no iPhone no mesmo momento, porque o sync recusa schemas diferentes.
- Subagente `implementador` não responde (volta vazio); use o `general` com a especificação fechada.
- Decisão do usuário em 19/12/2026: quando uma edição tira o hábito do dia, a seleção passa para a próxima linha, como está no mockup.
- A bateria de hábitos roda com o relógio fixado numa sexta (`data` em `navegador.mjs`), porque a amostra tem hábitos semanais com dia da semana fixo. As outras baterias usam a data real.
- Enquanto o 7d não for publicado, o deploy é na mão a partir da versão de 18/12 (ver "Sync genérico" no `PLAN.md`).

## Web r11 (20/12/2026)
- O web foi trocado pela r11 (Sprawl): `Sprawl.tsx` no lugar do `Console`, com Início (`Inicio.tsx`), Tarefas, Corpo (`Agua.tsx` + `ModuloHabitos`) e Dinheiro ("em breve"). Rotas no hash, teclas `1` a `4`. Estilo em `src/estilos/sprawl.css`; a marca em `estrela.ts`; a abertura em `Abertura.tsx`.
- Água no web: `aguaVista.ts` (lógica pura, com teste) e as chamadas `/v1/registros` e `/v1/registro-metas/agua` em `api.ts`.
- Playwright: `fluxo.spec.ts` entra direto em `#tarefas`; `inicio.spec.ts` cobre o Início, a água e as rotas; 21 testes.
- Decisões do usuário: Dinheiro fica para depois do iOS; o deploy do web leva junto o schema 3 e o iPhone fica sem sync até o iOS ganhar a migração v3.
- `src/auth.test.ts` do servidor às vezes estoura os 5 s quando roda junto com os outros arquivos; sozinho passa.

## iOS r12 e cor cereja (22/12/2026)
- Mockup aprovado em `design/r12/ios/` (oito telas). A cor oficial passou a ser o cereja `#f5103f`, no web (`--sinal` em `sprawl.css`) e no iOS (`Tema.swift`, paleta única). O seletor de cores do mockup só aparece com `?cores`.
- iOS: quatro abas (Hoje, Tarefas, Corpo, Dinheiro); Ajustes abrem pelo sino do Hoje. Fontes Geist, Geist Mono, Doto e Instrument Serif (OFL) em `App/Fontes`.
- Água: botão "+250" na faixa e toque na faixa abre o detalhe (o mockup dizia segurar).
- As telas das abas recebem o `Painel` do `Console` por parâmetro: lendo `loja.painel` dentro delas, a aba Tarefas às vezes deixava de redesenhar depois de uma captura.
- Testes de interface: o iOS mostra "Salvar senha?" depois do login; o teste offline o dispensa pelo springboard.

## Dinheiro (r13, 24/12/2026)
- Mockup aprovado em `design/r13/` (web e iOS). O código está na `main`.
- Prontos e testados: servidor (schema 4, migração `0004_financas.sql`), importação do `finance-tracker`, `AnotaKit` v4 e a tela do web (`Dinheiro.tsx`, `DinheiroForm.tsx`, `Moeda.tsx`, `dinheiroVista.ts`; e2e em `dinheiro.spec.ts`). Detalhes em "Finanças" no `PLAN.md`.
- iPhone: `App/Telas/Dinheiro.swift` (extrato, lançar, ficha, metas/recorrentes/contas), ações com desfazer em `App/LojaDinheiro.swift` e regras em `AnotaKit/FinancasRegras.swift`. O `+` da barra abre o Lançar nesta aba.
- Depois de mexer numa recorrente, o iPhone chama `/v1/financas/resumo` no sync, porque é o servidor que gera os lançamentos.
- Publicado em 24/12/2026: migração `0004`, importação do `finance-tracker` (contagens e somas conferidas), servidor e web com o schema 4 e app instalado no iPhone (perfil até 31/12). Cópia do banco de antes e o SQL importado ficam em `~/Backups/anota`, fora do repositório.
- O `finance-tracker` não é mais lido: o que for lançado lá depois de 24/12 não chega ao Anota.
- No web, todo campo de valor usa `EntradaMoeda`, que mantém o cursor no fim; os dígitos entram da direita para a esquerda.
- Os testes de `dinheiro.spec.ts` rodam em série e dependem um do outro.

## Rodada 14 (24/12/2026)
- Feita direto no visual aprovado, sem mockup próprio, e publicada no mesmo dia: migração `0005`, servidor e web com o **schema 5** e app instalado no iPhone. A cópia do banco de antes está em `~/Backups/anota`.
- Web e iPhone: reembolsos ("devolvem?" e "a receber"), previsão do fim do mês, comparação entre meses, conta que vira tarefa, lista de compras, busca única e resumo da semana.
- Conta como tarefa: `as_task` sincroniza; `bill_tasks` só existe no servidor e liga a tarefa ao período. Concluir lança, reabrir desfaz (`contas.ts`). No iPhone sem rede, o lançamento aparece depois do sync. Ao editar uma recorrente no app, passe sempre `comoTarefa`: o padrão é `false`.
- Regras em `packages/shared/src/analises.ts` e `AnotaKit/Analises.swift`; `lerGasto` é conferido nos dois pela fixture `gastos.json`.
- iPhone: telas em `App/Telas/Rodada14.swift`, intent `LancarGasto` na Siri (a Siri pergunta o gasto, porque a frase de um atalho não aceita texto livre), widget `GastoWidget` e os links `anota://lancar?categoria=<id>` e `anota://compras`.
- Avisos (`Lembretes.swift`): véspera da conta às 19h, meta em 80% e estourada (uma vez cada por mês) e validade do app, 2 dias e 1 dia antes, lida do `embedded.mobileprovision`.
- Alexa: `apps/server/src/alexa.ts` e `alexaAssinatura.ts`, montada antes do `autenticar`. Só funciona com o segredo `ALEXA_SKILL_ID`; o passo a passo está em `apps/alexa/README.md`. O Worker usa `nodejs_compat` por causa do X509.
- Backup: `apps/server/scripts/backup.sh` exporta, confere abrindo no SQLite e guarda as 12 últimas `semanal-*.sql.gz` em `~/Backups/anota`; `instalar-backup.sh` agenda para domingo ao meio-dia (`remover` desliga).

## Rodada 15: plano do dia (24/12/2026)
- Mockup aprovado em `design/r15/ios/`, sem o "Hoje é diferente". Publicada em 24/12/2026: migração `0006_plano.sql`, servidor e web com o **schema 6** e app instalado no iPhone (perfil até 31/12). A cópia do banco de antes está em `~/Backups/anota`.
- Regras: no máximo 3 tarefas; de 8h às 17h em dia útil só trabalho e tarefas de até 10 min que não dependem de estar em casa; o resto depois das 17h15. Adiar em 3 dias pede uma saída (quebrar, marcar horário, virar decisão, desistir). Sem IA.
- As regras ficam em `packages/shared/src/plano.ts` e `AnotaKit/Plano.swift`, conferidas pela fixture `plano.json`. A montagem a partir da tarefa está em `apps/web/src/planoVista.ts` e em `montar` no Swift.
- `task_details` tem o id da série (ou da tarefa, se não repete). O que é da ocorrência (`step`, `postponed`, `wait_until`, `hidden_until`) só vale se `occurrence` for a tarefa atual. `day_plans` tem uma linha por dia, mesclada por `day`.
- iPhone: telas em `App/Telas/Dia.swift`, ações em `App/LojaPlano.swift`, agenda em `App/Agenda.swift` (EventKit, só leitura; os eventos não saem do aparelho) e cronômetro na tela de bloqueio em `Widgets/CronometroVivo.swift`. Links `anota://plano`, `agora`, `fechar` e `cronometro`.
- Avisos do plano: 7h45, 11h30 (só se nada foi feito), 17h15 em dia útil e 21h30. Como são agendados com o app aberto, a partir do terceiro dia sem abrir fica só o da manhã. O resumo das 9h só vale com o plano desligado.
- Web: janela em `Plano.tsx` (e agora?, seu dia, fechar o dia). Não lê a agenda, não edita passos de rotina e o cronômetro some ao recarregar a página.
- Testes de interface: `-anota-contexto <minuto>,<dia útil 0|1>` fixa o horário das regras e `-anota-adiadas <n>` simula adiamentos.
- Próxima rodada: fatura do cartão da XP, que precisa de um arquivo exportado.

## Web r29 (25/12/2026)
- Construída a partir de `design/r29/web/`, aprovado pelo usuário, no estilo do `DESIGN.md`. Publicada em 25/12/2026, sem migração (continua no schema 6), e juntada na `main` no mesmo dia. Versão anterior no Cloudflare: `61f181b0`. As seções r11, r13 e r14 deste arquivo descrevem o visual anterior do web; as regras de negócio continuam valendo.
- Telas: `Inicio.tsx`, `Tarefas.tsx` (com `Compras.tsx` e `Ficha.tsx`), `Corpo.tsx` (água e hábitos) e `Dinheiro.tsx` (seções extrato, para onde vai, previsão, a receber e contas fixas, no hash `#dinheiro/<secao>`). `Sprawl.tsx` guarda estado, atalhos e o aviso único. Estilo em `src/estilos/papel.css`.
- Desenhos em canvas ficam em `src/instrumentos/`, um por arquivo; o React fala com eles por `usePeca` e `usePor` (`pecas.tsx`). Peças comuns de tela também estão em `pecas.tsx`.
- Mudança que falha volta atrás e mostra "não salvou · sem rede" com "tentar de novo" (`executar(op, true)`); o id de um item novo é criado fora da operação, para a repetição não duplicar.
- Enter abre a ficha; com ela aberta, conclui. `x` conclui sempre. `/` abre a busca (não há botão). Hábito se cria e edita pela janela, e um dia passado se marca na semana.
- Fora desta etapa, por pedirem migração: "eu devo", gasto necessário ou cortável, e cartão, fatura e parcelas.
- A suíte ponta a ponta pode ser dividida: `ANOTA_E2E_PORTA=8801 ANOTA_E2E_PRONTO=1 npx playwright test dinheiro rodada14` usa banco e porta próprios e pula o build. `rodada14` depende de `dinheiro`.

## iPhone r30 (25/12/2026)
- Construído a partir de `design/r30/ios`, aprovado pelo usuário, sem migração (continua no schema 6). Instalado no iPhone e juntado na `main` em 25/12/2026 (perfil até 31/12). As seções r12 a r15 deste arquivo descrevem o visual anterior do iPhone; as regras de negócio continuam valendo.
- Telas em `App/Telas`: `Inicio`, `Tarefas` (com compras), `Corpo`, `Dinheiro` (cinco seções), `Entrada` (acesso e abertura) e `Console` (barra, ações do pé e aviso). Toda janela é um caso de `Folha` em `Loja.swift`, mostrado por `FolhaRaiz` (`Folhas.swift`, `FolhasDia.swift`, `FolhasDinheiro.swift`): para abrir, `loja.folha = .caso`.
- Peças em `App/Pecas`, uma por arquivo, em `Canvas`; a tela fala com elas por `PecaVista`. Cores em `Cor` e `Tom` (`\.tom` é `.escuro` nas folhas); a `Paleta` e a fonte Doto saíram.
- Contas das telas em `AnotaKit/Quadro.swift`, com teste. `lerCaptura` decide se o texto é tarefa ou gasto.
- Numa `LazyVGrid` com mais de um `ForEach`, use ids diferentes entre eles: ids repetidos somem da grade.
- A notificação de meta não mostra faixa com o app aberto, porque cobria o desfazer.
- O ícone é a estrela de `DesenhoEstrela` com traço mais grosso.

## Conta de valor que varia (26/12/2026)
- Publicada e instalada em 26/12/2026 (perfil até 31/12). A cópia do banco de antes está em `~/Backups/anota`.
- Uma conta fixa pode ter `variable`: o valor dela é uma estimativa. Pede a migração `0007_valor_varia.sql` e o **schema 7** no servidor, no web e no iPhone.
- O servidor liga a tarefa à conta por `task_details.bill_id` (`ligarVariaveis` em `contas.ts`). Concluir abre "quanto veio?", e o valor vai em `task_details.paid_cents`, que viaja junto com a conclusão, também sem rede.
- `acertarEstimativas` (`financas.ts`) regrava `amount_cents` da conta com a média dos três últimos períodos pagos. Por isso previsão, metas e avisos não têm regra própria.
- Concluir sem valor (widget, "usar a estimativa") ou deixar a conta entrar sozinha lança a estimativa com a nota `VALOR_ESTIMADO`. Esse lançamento fica fora da média até alguém corrigir o valor, o que apaga a nota.
- Listas mostram `~` antes do valor, e o aviso da véspera diz "cerca de".

## Modo escuro (r31, 26/12/2026)
- Mockup aprovado em `design/r31`; cores na seção "Modo escuro" do `DESIGN.md`. Sem migração (continua no schema 7).
- Segue o sistema no web e no iPhone, com opção de fixar claro ou escuro, guardada só no aparelho (`anota.tema` no web, `anota.aparencia` no iPhone).
- Web: `tema.ts` põe `data-tema` no `html`, e as cores do escuro ficam em `estilos/escuro.css`. As peças leem as cores por `lerCores` (`instrumentos/base.ts`), chamado a cada troca. Botão em `BotaoTema.tsx`.
- iPhone: as cores de `Cor` mudam sozinhas (`Color.par`). `Cor.peca` é o cheio dos desenhos e `Cor.flutua` o fundo do que flutua. As folhas forçam `colorScheme` escuro; dentro delas use `tom`, não `Cor.tinta` nem `Cor.papel`.
- Widgets e tela bloqueada seguem sempre o sistema, mesmo com a aparência fixada no app.

## Abas de Tarefas (26/12/2026)
- Web e iPhone têm só `abertas`, uma aba por projeto ativo (hoje, Metas 2026) e `compras`. Hoje, próximos, inbox e todas saíram: misturavam "quando" com "de qual área", e "todas" excluía a inbox no web. Sem migração.
- `abertas` é uma lista só, em grupos: atrasadas, hoje, próximas e sem data. Tarefa de projeto só entra nela se estiver atrasada, for de hoje ou fixada; a de projeto arquivado, que não tem aba, entra sempre.
- "Sem data" mostra as 10 mais novas e um "mostrar mais". Tarefa sem área nem projeto mostra os botões de área na linha, e o Início filtra só essas em "sem área".
- Regras em `conjunto` e `grupos` (`vista.ts`) e em `Quadro.grupo`, `abertas` e `grupos` (`Quadro.swift`). A coluna `inbox` continua no banco e no sync, mas nenhuma tela se baseia nela. O link `anota://inbox` abre abertas com o filtro "sem área".

## Pomodoro (26/12/2026)
- No lugar do "se eu tiver", que saiu do web e do iPhone. Fica só no aparelho (`anota.pomodoro` no `localStorage` e no `UserDefaults`), sem servidor nem sync: o do web e o do iPhone são independentes.
- Regras em `pomodoroVista.ts` e `AnotaKit/Pomodoro.swift`, iguais nos dois. A pausa começa sozinha; o foco seguinte espera o usuário. Começar um pomodoro para o cronômetro do "e agora?", e vice-versa.
- Peças: a ampulheta é o foco de agora e o tomate é o ciclo, um quarto por foco. No web, `instrumentos/ampulheta.ts`, `tomate.ts` e `pomodoro.ts`, que troca uma pela outra; no iPhone, `Pecas/Ampulheta.swift` e `Tomate.swift`.
- Web: janela em `Pomodoro.tsx` (tecla `f` ou a coluna direita de Tarefas). `despertador.ts` é um worker, porque o navegador atrasa os timers de aba escondida.
- iPhone: folha e entradas em `Telas/FolhaPomodoro.swift` (faixa no fim de abertas e botão redondo na barra de Tarefas), ações em `LojaPomodoro.swift`, link `anota://pomodoro`.
- Tela bloqueada: a mesma atividade ao vivo serve o cronômetro e o pomodoro, e `refletirTempo` atualiza uma de cada vez, em fila. O app não roda no fim do foco, então o estado já leva o fim da pausa (`depois`) e a vista troca sozinha quando o `staleDate` vence.
- Teste: `-anota-pomodoro <fase 0|1>,<rodada>,<segundos que faltam>,<correndo 0|1>`.
- Apagar uma tarefa espera a edição dela que ainda está a caminho (`edicoes` em `Sprawl.tsx`).

## Widgets e Dynamic Island (26/12/2026)
- Cada widget tem a peça da sua tela: Hoje (DNA do dia, com a marca de agora), Pomodoro (tomate parado, ampulheta contando), Água (garrafa e "+250"), Hábitos (fichas que viram), Lançar gasto (pilha de moedas). Só no iPhone, sem migração.
- Peças em `Widgets/PecasMini.swift`, telas em `Vistas.swift` e `Foco.swift`, atividade ao vivo em `CronometroVivo.swift`. Widget não anima sozinho: a animação só acontece quando o dado muda ou no toque. A areia desce de verdade porque um `ProgressView(timerInterval:)` girado serve de máscara (`NivelVivo`).
- `Provedor` gera uma entrada a cada 10 min, por 2 h, para a marca de agora andar.
- Os botões de tempo usam `MudarTempo` (`LiveActivityIntent`), que roda no processo do app e chega à `Loja` por `Controle.tempo`. O parâmetro é `String`: com `AppEnum`, o toque falhava porque o intent existe nos dois módulos.
- O pomodoro mora nas preferências do App Group (`Compartilhado.preferencias`); a chave antiga ainda é lida.
- Central de Controle: "Anotar" e "Foco" (`Pacote.swift`).
- No modo tingido, fundo cheio com letra some: use `Pilula` nos botões e `Estampa` nos desenhos.
- Fotos: `-anota-vitrine -anota-exemplo` (com `-anota-meio` ou `-anota-fim`). `testZWidgetsNaTelaDeInicio` põe widgets na tela de início; rode num simulador novo e descartável, com `ANOTA_FOTOS`.

## Carreira (r32, 27/12/2026)
- Mockup aprovado em `design/r32/web`. Pede a migração `0008_carreira.sql` e o **schema 8** no servidor, no web e no iPhone. Publicada e instalada em 27/12/2026 (perfil até 31/12). A cópia do banco de antes é a `semanal-20261227.sql.gz`, em `~/Backups/anota`. Versão anterior no Cloudflare: `ce276baa`.
- Web: `Carreira.tsx` (plano, vagas, o que falta, em `#carreira/<secao>`, tecla `5`), contas de tela em `carreiraVista.ts`, peça `mapa`. O iPhone só aceita o schema; ainda não tem a tela.
- Regras em `packages/shared/src/carreira.ts`: `percurso` monta mundos e fases. A fase só fica feita com `done_on` e todas as tarefas prontas. Tarefa `job` é a própria vaga; `interviews` e `weeks` são contadas das vagas.
- Dados: `node scripts/importar-carreira.mjs <pasta da carreira> <plano.json> <saida.sql>` em `apps/server`, e depois `wrangler d1 execute anota --file`. O plano real fica em `~/Backups/anota/carreira-plano.json`, fora do git. Pode repetir: a importação não apaga o que foi marcado.
- `caiu` em `Sprawl.tsx` só volta a falso quando o servidor responde (`cursor`). Antes, a própria volta atrás de uma mudança escondia o "tentar de novo".

## Vagas dinâmicas (r33, 27/12/2026)
- Mockup aprovado em `design/r33/web`. Pede a migração `0009_vagas_dinamicas.sql`; o schema continua 8 e o iPhone não precisa ser reinstalado. Publicada em 27/12/2026. A cópia do banco de antes é a `anota-antes-0009-20261227-2120.sql`, em `~/Backups/anota`. Versão anterior no Cloudflare: `9ce3cbba`.
- Servidor: `busca.ts` anda um passo por vez, pelo cron a cada 20 min ou por `POST /v1/carreira/buscar`. Triagem em `packages/shared/src/triagem.ts`; fila, metas e meta da semana em `carreira.ts`. Decisões em "Decisões das vagas dinâmicas" no `PLAN.md`.
- Web: peças `fichario` (vagas) e `mesa` (o que falta). Teclas em vagas: setas folheiam, Enter manda, `x` não serve, `s` depois, `c` currículo pronto, `o` abre o anúncio.
- CPU medida em produção: cerca de 17 ms por página lida (máximo 46) e 9 ms por conferência, acima dos 10 ms do plano grátis, mas sem corte em 68 passos. Se aparecer `exceededCpu`, diminua `PAGINA` em `busca.ts`.
- O alvo de 60 por semana está em teste até 10/01/2027: compare com "chegam N por semana" na tela de vagas.
- Os testes de `carreira.spec.ts` rodam em série, e o segundo grava o plano: para dividir com `-g`, inclua sempre "sem plano|só conclui".
- `design/r33/web/dados.local.js` tem dados reais e fica fora do git: fotos para o repositório usam `?exemplo`, que não o carrega.

## Publicação automática
- `.github/workflows/deploy.yml` roda depois do CI verde na `main` e publica o Worker quando `apps/web`, `apps/server` ou `packages/shared` mudaram desde a tag `publicado`, que marca o último commit no ar. A decisão está em `.github/scripts/decidir.sh`, com teste no CI.
- Com migração nova o job falha de propósito. Depois de todo deploy manual, mova a tag: `git tag -f publicado && git push -f origin refs/tags/publicado`.
- Usa os segredos `CLOUDFLARE_API_TOKEN` (permissão de editar Workers) e `CLOUDFLARE_ACCOUNT_ID`, gravados no GitHub e testados em 25/12/2026. Todo envio à `main` que mexe nessas pastas vai para produção: peça confirmação ao usuário antes.

## Onde paramos (19/12/2026)

Todo o plano original (Fases 0 a 5) está feito, publicado e aprovado pelo usuário no uso real. A Fase 6 (Alexa) foi escrita na rodada 14. A Fase 7 (superapp por módulos) está em andamento: o próximo passo é o 7d. O que aconteceu depois das fases:
- Web: capturar com uma área ou projeto aberto deixa a tarefa nele, sem passar pela inbox. O painel console.log foi removido. O desfazer da captura foi para o aviso embaixo do campo e apaga também no servidor.
- Produção: https://anota.joaotapparo.workers.dev, que serve a API e o web. O token fica no Keychain do Mac (`security find-generic-password -s anota-producao -a AUTH_TOKEN -w`) e como `wrangler secret`. O `wrangler` está logado só com `account:read`, `user:read`, `workers_scripts:write` e `d1:write`, com a credencial no Keychain. Se uma operação pedir outra permissão, explique ao usuário qual é e para quê antes de pedir.
- iPhone: o app foi instalado por Wi-Fi, sem cabo, com conta Apple gratuita. O perfil dura 7 dias a partir de quando foi gerado; renove com `apps/ios/instalar-iphone.sh` (veja Comandos). O App Group já está registrado.

Próximos passos sugeridos, ainda não feitos. Pergunte ao usuário antes de começar:
1. O usuário ativar o 2FA na conta Cloudflare (está no plano, em Segurança).
2. Criar a skill da Alexa no console da Amazon (`apps/alexa/README.md`).
3. Script de reinstalação no iPhone com um comando só, por causa da validade de 7 dias.
4. CI do iOS: rodar `swift test` do `AnotaKit` no GitHub Actions (runner macOS).
5. Verificação da Fase 5: o usuário usar o app fora de casa, no 4G.

Observação: um `workerd` antigo da sessão do opencode pode estar ocupando a porta 8790. Ele não foi iniciado por este agente e não deve ser encerrado sem perguntar.

## Comandos
- Na raiz: `pnpm lint`, `pnpm typecheck` e `pnpm test`, que valem para todos os pacotes.
- `pnpm dev` sobe a API local com `wrangler dev`. Antes da primeira vez: crie `apps/server/.dev.vars` com `AUTH_TOKEN=<token>` e rode `pnpm --filter @anota/server exec wrangler d1 migrations apply anota --local`.
- `pnpm --filter @anota/web dev` sobe o web em Vite com proxy de `/v1` para o `wrangler dev` (porta 8787). `pnpm --filter @anota/web build` gera os estáticos em `apps/server/public`, que o Worker serve.
- `pnpm test:e2e` roda o Playwright: faz o build, cria um D1 local novo em `apps/web/.e2e` e sobe o `wrangler dev` na porta 8791 com o token `token-e2e`. Localmente usa o Google Chrome; no CI, o Chromium do Playwright.
- iOS: `cd apps/ios/AnotaKit && swift test` roda a lógica (parser, sync, banco) no Mac, sem simulador. `apps/ios/e2e.sh` sobe um servidor limpo na porta 8795 e roda `xcodebuild test` (unidade + interface) no simulador; aceita argumentos do `xcodebuild`, como `-only-testing:AnotaUITests/FluxoUITests/<teste>`. Rode um simulador por vez: com dois, o Mac de 8 GB perde toques e os testes falham à toa. O projeto Xcode é gerado: `cd apps/ios && xcodegen generate`. Para o iPhone: crie `apps/ios/Config/Local.xcconfig` com `DEVELOPMENT_TEAM = <time>`, compile com `-destination 'generic/platform=iOS' -allowProvisioningUpdates` e instale por Wi-Fi com `xcrun devicectl device install app`.
- Reinstalar no iPhone: `apps/ios/instalar-iphone.sh`. Guarda os perfis do Anota que vencem em menos de 3 dias, compila (o Xcode pede perfis novos de 7 dias, sem esperar o vencimento), instala por Wi-Fi e mostra a nova validade.
- Deploy manual: `pnpm --filter @anota/web build`, depois em `apps/server`: `wrangler d1 migrations apply anota --remote` (se houver migração nova) e `wrangler deploy`. Peça confirmação ao usuário antes de cada deploy. Com migração nova o deploy é sempre manual, porque o automático não a aplica.
- `node design/verificar.mjs [nomes...]` roda a regressão dos mockups; precisa do Google Chrome.
- `node design/fotografar.mjs` e `node design/gravar-gifs.mjs` refazem as fotos e os GIFs do README (Chrome e ffmpeg). Rodada nova: acrescente a foto, a linha em `design/index.html` e a seção "Como o design chegou aqui" do README.

## Convenções de código
- Identificadores em português. Campos JSON e colunas do banco em inglês (snake_case), com os mesmos nomes.
- Timestamps em ISO canônico UTC com milissegundos (`paraIso` e `doIso` de `@anota/shared`). Ids são UUIDv7 gerados pelo cliente (`uuidv7`).
- Fuso: offset em minutos no estilo ISO (-180 em São Paulo), sempre por parâmetro. Nenhum código depende do fuso da máquina.
- Erros da API: `{ erro, detalhes? }`, com os códigos `corpo_invalido`, `consulta_invalida`, `parametro_invalido`, `referencia_invalida`, `nao_encontrado`, `conflito`, `nao_autorizado`, `limite_excedido` e `erro_interno`.
- iOS: a lógica pura e o banco ficam no `AnotaKit`, com paridade conferida contra as fixtures de `packages/shared/fixtures`. Toda mudança local passa pelo `Repositorio`, que carimba `updated_at` monotônico e marca a linha na tabela `pendentes`. O JSON enviado ao servidor leva `null` explícito (o esquema do servidor é estrito).
- Servidor: cada domínio tem um arquivo com seu roteador Hono (`tarefas.ts`, `areas.ts`, `projetos.ts`, `sync.ts`, `meta.ts`). Só `index.ts` monta as rotas e aplica `autenticar`.
- Testes da API: cada arquivo de teste ganha um D1 próprio com as migrações aplicadas pelo `src/testes/setup.ts`, mas os dados persistem entre testes do mesmo arquivo; comece com `beforeEach(limparBanco)`. Um roteador ainda não montado é testado com `app.request(caminho, init, env)`.
- As decisões tomadas na implementação da Fase 1 estão na seção "Decisões da Fase 1" do `PLAN.md`.

## Regras
- **Visual:** `DESIGN.md` é obrigatório em toda tela nova ou refatorada. A tela de referência é Dinheiro › Para onde vai.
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
`apps/ios` (`AnotaKit`: pacote Swift com a lógica e o GRDB; `App`: SwiftUI; `Widgets`: extensão WidgetKit; `Compartilhado`: código dos dois alvos, como tema e intents; `project.yml` do xcodegen), `apps/web` (React; testes de unidade em `src/*.test.ts` e ponta a ponta em `e2e/`), `apps/server` (Hono + D1; testes dentro do runtime do Workers com `@cloudflare/vitest-plugin`), `packages/shared` (Zod + parser pt-BR), `design/` (mockups).
