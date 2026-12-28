# DESIGN.md — padrão visual do Anota

Regra obrigatória para toda tela nova ou refatorada. A tela de referência é **Dinheiro › Para onde vai** (`design/r29/web/index.html#dinheiro/gastos`), dissecada na seção 1. Cores, letras e medidas vieram da tela **Corpo**, medida no navegador a 1470 × 830 (`design/r18/web/index.html#corpo`; estilos em `design/r11/base.css`, `r11/web/app.css` e `r18/web/app.css`).

- **Medido**: valor que existe hoje na Corpo.
- **Regra**: o que as outras telas devem seguir. Aparece quando a Corpo não define o caso ou quando o valor medido tem um problema.

Se algo aqui conflitar com um mockup antigo, vale este arquivo.

## 1. Tela de referência: Para onde vai

É a tela aprovada como a melhor do sistema. Toda tela nova segue estas nove lições. **A torre não se repete em nenhuma outra tela.**

1. **Pergunta, prova, ação.** A esquerda responde (quanto saiu e com quê), o centro prova (a torre), a direita deixa mexer (se eu cortar). Lê-se uma vez, da esquerda para a direita.
2. **O número responde e a linha embaixo explica.** Número gigante, unidade em mono ao lado e uma frase curta em mono 12px com o dado em `--tinta`: `mais em **moradia** · 36% de tudo que saiu`.
3. **A lista é dividida em grupos com total.** Cabeçalho em mono 12px à esquerda, total em mono 500 13px à direita e linha de 1px `--tinta` embaixo. No máximo dois grupos.
4. **Toda linha tem a mesma anatomia:** nome, tracinhos, valor, detalhe e botão. Veja "Linha com tracinhos".
5. **A peça é sólida.** Tinta cheia, volume, serrilha em cor de papel. Ela tem peso; não é um gráfico nem uma grade de pontos.
6. **A peça e a lista são o mesmo dado.** Cada parte da peça tem nome, na mesma palavra da lista, e o tamanho dela é o valor.
7. **Mexer à direita muda o centro na hora.** Cortar um gasto afina a moeda e a torre assenta. A ação nunca fica só no número.
8. **Uma cor separa os grupos.** Tinta é o necessário, cereja é o que pede atenção. Não há terceira cor sem significado.
9. **Fecha com a consequência.** O último bloco traduz a ação em futuro: `3.342 reais a mais em um ano`.

### Linha com tracinhos

| Parte | Medida |
|---|---|
| Altura | 33px, linha de 1px `--linha` embaixo |
| Colunas | `104px` · `1fr` · `88px` · `40px` · `26px`, com 12px entre elas |
| Nome | Geist 400 13px |
| Tracinhos | 24 traços de 4px de altura, 3px entre eles, raio 1px, acendendo em sequência |
| Valor | Geist Mono 500 13px, alinhado à direita |
| Detalhe | Geist Mono 11px, `--tinta-2`; em alerta, `--sinal-texto` |
| Botão | círculo de 26px sem contorno; enche de tinta ao passar o mouse |

Cor do traço: tinta é o normal, azul é o que entra ou está livre, cereja é alerta ou acima de 90%. Parcelas usam um traço por parcela. É o único medidor de lista do sistema: não use barra cheia, anel nem bolinhas.

## 2. Estilo: retrô técnico

O nome do estilo é **retrô técnico**: um manual de instrumento dos anos 70 que ganhou vida. Junta três referências:

- **Aramado (wireframe 3D):** o volume é contado pelas linhas que contornam o objeto.
- **Desenho técnico:** cada parte tem nome, ligada por um fio (linha de chamada).
- **Design suíço:** papel, grade, número gigante e poucas cores com significado.

### Como desenhar uma peça

1. **É um objeto com três dimensões.** Mostra pelo menos duas faces, vistas um pouco de cima ou de lado. Sólido de revolução (garrafa, moedas, eixo), extrusão (engrenagem, placa, relevo) ou fita (DNA).
2. **As linhas seguem a forma.** Meridianos em volta de um sólido, riscos na espessura de uma extrusão, raios em uma face redonda. Linha que não descreve a superfície não entra.
3. **Dois estados, sem meio-termo.** *Cheio*: cor chapada com linhas em `--papel`, para o que existe, aconteceu ou está escolhido. *Vazado*: `--papel` com linhas em tinta, para o que falta, está livre ou está fora do filtro. No DNA, o cheio é o que ainda vem e o claro é o que passou.
4. **Sem luz.** Nada de degradê, brilho, textura, transparência ou sombra. A profundidade vem da linha e do que fica na frente.
5. **Cor inteira por parte.** Uma parte tem uma cor só, com o significado da seção de cores.
6. **O objeto vem do assunto.** A forma tem que explicar o dado: copo enche garrafa, área move engrenagem.
7. **Gira devagar e responde.** As linhas andam pela superfície o tempo todo. O tamanho muda com mola quando o dado muda.

| Traço | Espessura | Força |
|---|---|---|
| Contorno | 1.3 a 1.6px | 100% |
| Linha de superfície, cheio | 1 a 1.2px `--papel` | 50 a 60% |
| Linha de superfície, vazado | 1px tinta | 30 a 60% |
| Divisão entre partes | 1.5 a 1.8px | 100% |
| Fio até o nome | 1px `--tinta` | 100% |
| Agora | 2px cereja, bolinha de raio 8 | 100% |

Medidas: elipse de 22 a 24% do raio nos sólidos de revolução; distância de 5 a 8px entre linhas; código das peças em `design/r29/web/instrumentos.js`.

Vale para as peças do centro e, em miniatura, para a navegação e a estrela. Ícones, azulejos, listas e gráficos de barrinhas continuam planos.

## 3. Princípios

1. **Papel contínuo.** O fundo é uma folha só. Não há cartão em volta de seção nem painel lateral preto.
2. **Um número gigante por tela.** É a resposta da tela. Só ele tem esse tamanho.
3. **Um objeto próprio por tela.** No centro fica uma peça que desenha o dado daquela tela e reage quando ele muda. A peça nasce do assunto e não se repete em outra tela.
4. **Linha fina separa; caixa cheia chama.** Listas usam linha de 1px. Fundo cheio é só para azulejo e botão.
5. **Cor é significado.** Cereja é agora ou atenção. Azul é o que entra (água, dinheiro). O resto é tinta sobre papel.
6. **Movimento é resposta.** Anima quando algo muda, entra ou é tocado. As exceções são a peça do centro e a estrela da coluna, que nunca param.

## 4. Cores

| Token | Hex | Uso | Contraste no papel |
|---|---|---|---|
| `--papel` | `#e7e4de` | fundo da tela | — |
| `--tinta` | `#161616` | texto, azulejo e botão principal | 14,3 |
| `--tinta-2` | `#5b5a55` | legenda e texto de apoio | 5,4 |
| `--tinta-3` | `#75736c` | eixo e escala | 3,7 |
| `--linha` | `#161616` a 14% | linha entre itens | — |
| `--apagado` | `#c8c5be` | traço vazio | — |
| `--contorno` | `#b9b5ad` | círculo vazio | — |
| `--futuro` | `#cdc9c1` | o que ainda não aconteceu | — |
| `--sinal` | `#f5103f` | agora, atenção, azulejo de destaque | 3,3 |
| `--sinal-fundo` | `#d80d38` | fundo cereja com texto em cima | — |
| `--eletrico` | `#3d63ff` | o que entra | 3,7 |
| `--papel-claro` | `#ecebe6` | texto sobre tinta | 15,2 sobre tinta |
| `--apoio-escuro` | `#8f8e88` | texto de apoio sobre tinta | 5,5 sobre tinta |

A água é `--eletrico` chapado, sem degradê, com serrilha em cor de papel.

**Regra de leitura.** Texto pequeno pede contraste de 4,5, e três cores medidas não chegam lá. Em texto com menos de 24px:

| No lugar de | Use | Contraste |
|---|---|---|
| `--sinal` | `--sinal-texto` `#c70c33` | 4,7 |
| `--eletrico` | `--eletrico-texto` `#2747d8` | 5,6 |
| `--tinta-3` | `--tinta-2` `#5b5a55` | 5,4 |

Cereja e azul puros continuam em preenchimento, traço, ponto e número grande. Branco sobre cereja dá 4,2, então o azulejo cereja usa `--sinal-fundo` `#d80d38`, que dá 5,2. Item feito fica riscado em `--tinta-2`, nunca mais claro; na tinta, `#a3a29b`.

### Quando usar cada cor

**Vermelho pede o olhar, azul é o que entra, tinta é todo o resto.** Na dúvida, tinta.

| Cor | Significado | Onde |
|---|---|---|
| Cereja | **agora**: onde você está no tempo ou no app | linha do agora, dia de hoje, mês ou fatura atual, parcela atual, ponto da aba, contorno de foco |
| Cereja | **atenção**: algo passou do ponto ou vai passar | tarefa atrasada, meta em 90% ou mais, saldo que falta, ponto mais baixo da previsão, água atrás do ritmo, gasto que dá para cortar, excluir |
| Azul | **entra ou soma a seu favor** | água, salário, dinheiro livre, o que te devem e o que devolveram |
| Tinta | **normal** | texto, conta, gasto comum, tarefa em dia, hábito feito, botão, seleção |

Casos que confundem:

- **Gasto comum é tinta.** Gastar não é problema; estourar a meta é.
- **Concluir é tinta:** marca, faíscas e tinta que se espalha. Feito não pede atenção.
- **Azulejo cereja só com motivo.** Hábito: a maior série ainda não feita, depois das 18h, com o texto `perde a série hoje`. Cartão: fatura maior que o saldo ou vencendo em até 3 dias. Sem motivo, tinta ou vazado.
- **Bolinha da pílula é clara com ícone de tinta.** É azul só no botão de água.
- **Mouse por cima, seleção e arraste são tinta.** Só o contorno de foco do teclado é cereja, porque marca onde você está.
- **Aviso tem ponto claro;** azul se for água.
- **Verde e laranja não existem.** Dinheiro que entra é azul.
- **Quando os dois se encontram, atenção ganha:** dia de hoje com entrada fica cereja.
- **Cor nunca vai sozinha:** sempre há palavra, sinal ou número dizendo o mesmo (`atrasada`, `+`, `119%`).
- **Texto selecionado** pode usar cereja.
- **Sobre tinta, as cores clareiam:** cereja vira `#ff5c78` e azul vira `#8fa6ff`.

**Proporção**: cerca de 80% papel, 15% tinta e 5% cor. No máximo um azulejo cereja por grupo.

### Modo escuro

Aprovado em 26/12/2026 (`design/r31`). São as mesmas telas com papel e tinta invertidos: muda a cor, nunca a forma, a medida nem o movimento.

| Token | Claro | Escuro | Uso |
|---|---|---|---|
| `--papel` | `#e7e4de` | `#151513` | fundo da tela |
| `--tinta` | `#161616` | `#e7e4de` | texto, contorno, pílula |
| `--peca` | `#161616` | `#d2cfc7` | cheio das peças, um tom abaixo do texto |
| `--grafite` | — | `#282723` | o que flutua e o que é cheio com texto em cima: janela, ficha, folha, aviso, azulejo, dia escolhido, linha selecionada |
| `--tinta-2` | `#5b5a55` | `#a5a299` | legenda |
| `--tinta-3` | `#75736c` | `#85827a` | eixo |
| `--linha` | tinta a 14% | `#e7e4de` a 16% | linha entre itens |
| `--apagado` | `#c8c5be` | `#403e39` | traço vazio |
| `--contorno` | `#b9b5ad` | `#5e5b54` | círculo vazio |
| `--futuro` | `#cdc9c1` | `#45433d` | o que ainda não aconteceu |
| `--fraco` | `#aaa69c` | `#6d6a62` | parte da peça que passou ou está desligada |
| `--sinal-texto` | `#c70c33` | `#ff5c78` | cereja em texto pequeno |
| `--eletrico-texto` | `#2747d8` | `#8fa6ff` | azul em texto pequeno |

- Cereja e azul de preenchimento são os mesmos nos dois modos.
- A pílula vira papel com texto em tinta. O que flutua nunca é papel: é grafite com `--papel-claro`.
- Segue o sistema por padrão. A escolha de fixar claro ou escuro fica só naquele aparelho.
- Web: botão no pé da coluna, com a esfera que vira lua; o tema novo se abre em círculo a partir dele. iPhone: Ajustes, em aparência.
- Cor nova sempre entra com os dois valores. Nunca escreva um hex direto na tela ou na peça.

## 5. Tipografia

| Papel | Fonte e peso | Tamanho / linha | Espaço entre letras |
|---|---|---|---|
| Número gigante | Geist 200 | `clamp(120px, 12.5vw, 220px)` / .78 | −.08em |
| Número de fecho | Geist 200 | 76px / .8 | −.07em |
| Número de azulejo | Geist 500 | 34px / 1 | −.045em |
| Número em janela ou ficha (regra) | Geist 200 | 56 a 84px / 1 | −.06em |
| Frase | Instrument Serif itálico 400 | 28px / 1 | 0 |
| Botão | Geist 500 | 17px | 0 |
| Texto | Geist 400 | 15px / 1.45 | 0 |
| Nome em azulejo | Geist 400 | 14px / 1.45 | 0 |
| Nome em lista | Geist 400 | 13px / 1.45 | 0 |
| Legenda | Geist Mono 400, maiúsculas | 12px / 1.45 | .04em |
| Eixo e detalhe | Geist Mono 400, maiúsculas | 11px / 1.45 | .04em |

- O número gigante sobe à esquerda (`margin-left: -.05em`) para alinhar opticamente com a coluna. A unidade fica ao lado, em mono, na base.
- **Regra:** 11px é o mínimo. Fora da tabela, só estes:

| Papel | Medida |
|---|---|
| Título de item aberto, campo da busca e da captura | 28px, −.035em, Geist 500 no título e 400 no campo |
| Número do dia na semana | Geist 22px |
| Número de azulejo de conta | Geist 500, até 28px |
| Ícone de texto dentro da pílula | 18px |
| Nome na coluna de navegação | Geist 500 13px |
| Abertura: número, saudação e chamada | Geist 200 `min(17vw, 34vh)`, serifa 40px, Geist 500 22px |

- **Regra:** se o número tiver mais de cinco caracteres, ele encolhe até caber na coluna; nunca corta.
- **Regra:** no máximo uma frase em serifa por coluna, e curta. Nota e texto corrido são Geist 15px.
- **Regra:** Doto (matriz de pontos) saiu com a abertura antiga. Não usar.

## 6. Espaçamento

Medidos: 2, 3, 4, 6, 8, 10, 12, 14, 15, 16, 18, 24, 26 e 30px. **Regra** para telas novas:

| Token | px | Onde |
|---|---|---|
| `--e1` | 4 | número e nome |
| `--e2` | 8 | entre azulejos, gráfico e eixo |
| `--e3` | 12 | entre botões |
| `--e4` | 16 | dentro do azulejo, fecho |
| `--e5` | 24 | legenda e conteúdo, entre blocos |
| `--e6` | 32 | número gigante e o que vem depois |

**Grade da tela** (medido):
- Três colunas: `minmax(0, 1.1fr) 280px minmax(0, 1fr)`.
- Espaço entre colunas: `clamp(28px, 3.4vw, 60px)`.
- Margem: 30px no topo (`--topo`), `clamp(28px, 4vw, 64px)` nas laterais e 40px embaixo.
- Esquerda lê, centro mostra, direita age. A ação principal fica na base da coluna esquerda.
- **Regra:** a tela cabe em 100vh; só as listas rolam.

## 7. Cantos

| Elemento | Raio |
|---|---|
| Traço | 1px |
| Azulejo, ficha, janela | 22px |
| Pílula | 999px |
| Botão redondo, ponto, marcar | 50% |

**Regra:** só estes. Nada de 6, 8, 10 ou 12px, nem dentro das janelas.

## 8. Sombras e bordas

- **Nada no conteúdo tem sombra.** O volume das peças vem das linhas (seção 2).
- Azulejo, botão e lista: sem sombra.
- Contorno de botão e azulejo vazado: 1.5px `--tinta`.
- Linha entre itens: 1px `--linha`. Linha que abre o fecho: 1px `--tinta`.
- **Regra:** o que flutua (janela, ficha, aviso) é tinta chapada, raio 22, sem sombra, textura nem desfoque. Um véu de tinta a 30% separa a janela da tela. O quadriculado preto antigo saiu.

## 9. Componentes

**Navegação: miniaturas.** Cada tela é representada pela miniatura da sua peça: DNA, engrenagem, garrafa, moedas e, na Carreira, três degraus com uma bolinha que sobe. Fica em coluna na lateral esquerda (escolha de 25/12/2026, `design/r27`). Não há barra no topo.

- As cinco ficam juntas, em células separadas por fio de 1px, com o nome colado no desenho. Nunca espalhadas pela tela.
- A tela atual enche de tinta de baixo para cima e se mexe. As outras são vazadas e paradas. Com o mouse em cima, a miniatura cresce um pouco e se mexe.
- Coluna de 84px (`--coluna`), com a estrela em cima. Células de 68 × 92px, nome de 13px embaixo do desenho.
- A miniatura da garrafa é tinta, não azul: ali ela indica a tela, não a água.
- Fica no papel, sem caixa preta, sombra nem textura.
- Não leva letreiro nem botão de buscar; a busca abre com `/`.
- A estrela tem oito faces à vista, alternando cheia e vazada, riscadas da crista até a borda. Balança até 0,4 radiano para cada lado (acima de 0,53, metade das pontas de cima e de baixo some), segue o mouse, dá uma volta quando se passa por cima e leva ao Início.
- Recusadas: teclas de rádio em 3D, fita entre rolos e régua de sintonia.

**Abertura.** A estrela é desenhada como numa prancheta, no papel, em cerca de 3,5 s:

1. Eixos tracejados e círculos de construção, em cinza.
2. Contorno, riscado e, por último, as faces cheias.
3. Cada ponta vira uma chamada com dado real: coisas do dia, tarefas, corpo e dinheiro. O número grande é o mesmo do Início.
4. A estrela dá uma volta, encolhe e pousa no seu lugar na coluna, enquanto a tela aparece.

A linha de baixo com o ponto cereja é o andamento. Clique ou tecla pula direto para o passo 4. Com movimento reduzido, o desenho aparece pronto e some sem voo. Nada de chiado, tela preta ou texto falso de sistema.

**Legenda de seção.** Mono 12px, `--tinta-2`, no formato `água · hoje`, sem numerar as seções, com 24px até o conteúdo.

**Pílula (ação principal).** 64px de altura, até 380px de largura, fundo `--tinta`, texto `--papel-claro`. Bolinha de 44px à esquerda, clara (azul só na água), com o ícone, e informação em mono à direita. Ao passar o mouse, a bolinha gira 90° e fica branca, e as letras rolam. Ao clicar, encolhe para .96. Uma por tela.

**Botão redondo (ação secundária).** 64px, contorno de 1.5px, mono 500 14px. Ao passar o mouse, enche de tinta. No máximo três ao lado da pílula.

**Azulejo.** Raio 22, 15px por dentro, altura `clamp(112px, 17vh, 150px)`, em grade de duas colunas com 8px entre eles. Ícone de 24px (traço 1.6) no alto à esquerda, estado em um círculo de 26px no alto à direita, número, nome e detalhe embaixo. Três versões:
- cheio de tinta;
- cheio de cereja, só quando pede atenção;
- vazado, com contorno.

**Regra:** quando a altura não comporta 24px de ícone, o ícone sai. Azulejo de conta tem nome, número (até 28px) e detalhe empilhados, nunca posicionados um sobre o outro.

Ao passar o mouse, sobe 5px e gira −.8°. Ao marcar, a tinta se espalha a partir do ponto do clique.

**Gráfico de linhas.** Só linhas verticais de 1.4px a cada 4px. Tinta é o normal, azul é o que entrou ou está no ritmo, `--futuro` tracejado é o que falta. Uma linha cereja com bolinha marca o agora. Sem grade e sem caixa.

**Lista.** Linhas de 36px com linha de 1px no topo. Em Tarefas a linha é única: marcar (18px), título, área, hora, duração e botão de 26px. A semana de um hábito são sete tracinhos, com o de hoje em cereja enquanto falta.

**Semana.** Substitui a grade do mês. Sete colunas, cada uma com dia da semana, número, até sete tracinhos empilhados (cereja atrasada, tinta aberta, cinza feita) e o dinheiro do dia. O dia escolhido é uma coluna de tinta, raio 22. Setas mudam a semana; soltar uma tarefa em um dia muda a data dela.

**Fecho.** Linha de 1px `--tinta`, número fino de 76px, frase em serifa e detalhe em mono. É a última coisa da coluna direita.

**Peça do centro (regra).** Cada tela tem a sua:

| Tela | Peça | O que se mexe |
|---|---|---|
| Corpo | garrafa de linhas com água chapada; cada copo é uma faixa com nome, a meta é o começo do gargalo e a linha cereja é onde a água deveria estar agora | clicar bebe 250 ml: a gota cai e a água sobe; remover um copo desce |
| Tarefas | trem de engrenagens com espessura e cubo saltado, uma por área; o tamanho é o que está aberto, e cereja tem atrasada | concluir encolhe e acelera; clicar filtra a área e esvazia as outras |
| Início | DNA em pé, das 6h às 22h, com duas fitas riscadas e a mesma largura do começo ao fim: hora com tarefa é cheia, o que passou é claro | gira sempre; clicar anota na hora; soltar uma tarefa marca o horário |
| Dinheiro, extrato | tambor visto de lado, um gomo por dia do mês, com o comprimento do que saiu; vazado é conta que vem, azul é entrada | gira com a roda do mouse, arrasto e setas; a lista acompanha o dia |
| Dinheiro, para onde vai | pilha de moedas, uma por categoria, com a espessura do gasto | giram; cortar afina a moeda |
| Dinheiro, previsão | relevo na largura toda, um bloco por dia, com a altura do saldo; cheio é dia com conta, cereja é o ponto mais baixo ou o que falta | simular um gasto afunda o relevo; o mouse levanta o dia |
| Dinheiro, cartão | vista explodida: o cartão em cima e uma placa por fatura que vem, com a espessura do valor | gira com o mouse; compra nova engrossa a placa |
| Tarefas, compras | cesta de arame; cada item pende em cima, vazado, e cai dentro, cheio, quando é pego | clicar no item joga na cesta; fechar a compra esvazia |
| Dinheiro, contas fixas | cano em pé: o que entra chega em cima, cada conta é uma saída com registro, na ordem do dia, e o que sobra sai embaixo; a grossura é o valor. Cheia é conta paga, vazada é a que vem, tracejada é a desligada | os anéis descem pelo cano; clicar na saída ou desligar a conta fecha o registro e engrossa o cano dali para baixo |
| Carreira, plano | mapa de fases na largura toda: uma placa por trimestre, cada uma mais alta que a anterior, com um disco por fase e uma porta no fim. Cheio é feita, vazado é aberta, aro cereja é a de agora, aro duplo depende dos outros, claro com cadeado é fechada | a estrela pula de disco em disco; terminar o trimestre abre a porta |
| Carreira, vagas | fichário giratório com a vaga da vez na ficha da frente e quatro bandejas ao lado: mandei, entrevista, proposta e não deu; a altura da pilha é a conta | folhear gira o fichário; mandar faz a ficha voar para a bandeja; dá para arrastar |
| Carreira, o que falta | mesa de som: um controle por habilidade e um medidor por meta fixa ou vaga pronta; cereja é o que falta por completo, tracejado é anúncio não lido | subir o controle enche os medidores; a lâmpada acende quando nada falta por completo |
| Entrada | estrela na prancheta, toda vazada | balança; ao entrar, a abertura a preenche |

- **Água é só da Corpo.** Nenhuma tela usa vidro, degradê, bolhas ou sol desfocado.
- Toda peça segue a seção 2. Grade de pontos ou discos, desenho chapado sem volume e cartão com brilho foram rejeitados ou trocados.
- Cereja marca o agora, com linha de 2px e bolinha de 8px de raio. A exceção é a pilha, onde cereja é o que dá pra cortar.
- Nomes ficam à direita da peça, ligados por um fio de 1px, em Geist 13px, e são clicáveis.
- A garrafa e a torre estão aprovadas. As peças da `design/r22` foram bem recebidas (25/12/2026). A régua do topo da `design/r24` e as teclas e a fita da `design/r23` foram recusadas. Das cinco barras da `design/r25`, ficaram as miniaturas, em coluna. A abertura da `design/r27` foi aprovada (25/12/2026). A `design/r29` é a versão atual: traz janelas e fichas em tinta chapada, plano do dia, compras, hábito, calendário, entrada e sem rede, ainda sem a opinião do João. O eixo com discos das Contas fixas (`design/r28`) foi recusado.

**Abas (regra; a Corpo não tem).** Mono 12px sobre uma linha de `--tinta`, com ponto cereja na aba ativa. Em Tarefas, a aba é o tipo de coisa (abertas, metas, compras); a data vira grupo dentro da lista, e a área é filtro da peça, não aba. Substituem o painel lateral preto.

**Lista de liberação.** Uma ação que só vale com tudo pronto fica ao lado das tarefas que a liberam. Enquanto falta algo, a pílula é vazada e diz quanto falta (`Faltam 2 tarefas`); com tudo marcado, enche de tinta e diz a ação. Desmarcar uma tarefa fecha de novo.

**Campo de texto (regra; a Corpo não tem).** Dentro de uma pílula de contorno, ou apenas uma linha embaixo.

**Janela.** Lançar, ajustar saldo, fatura, fechar o dia e sua semana. No centro, com 24px por dentro. No topo, nome em mono 12px à esquerda, `esc fecha` à direita e um fio embaixo. O número, se houver, é Geist 200 de 66 a 84px. Embaixo à direita, no máximo dois botões de 48px: cancelar em contorno e o principal cheio de papel. Fecha com `esc` e clicando fora.

**Ficha.** O item aberto, no lugar da coluna direita, abaixo da linha das abas. Mesmo topo da janela, com × no lugar do `esc fecha`. Título, nota, campos em linhas (rótulo mono de 84px e opções) e a ação principal fixa na base. Nunca mostra código interno do item.

**Opção.** Cápsula de contorno, mono 500 11px; a escolhida é cheia. Serve para data, área, categoria e conta.

**Chave.** 38 × 22px, cheia de tinta quando ligada e `--apagado` quando desligada. O item desligado fica em `--tinta-2`, sem perder contraste.

**Busca e captura.** Mesma tinta, texto de 28px. A busca abre em cima e a captura embaixo. Resultado é linha de 40px: tipo em mono, nome em 15px e detalhe à direita; o escolhido é uma cápsula de papel. A lista rola dentro da janela e nunca passa da tela.

**Plano do dia.** Uma janela com três opções no topo: `e agora?`, `seu dia` e `fechar o dia`. Mostra uma tarefa ou no máximo três, sempre com o motivo da escolha. Adiar demais troca a janela por quatro saídas em lista. O cronômetro não é janela: ocupa o número gigante do Início, em cereja, porque é o agora.

**Calendário do mês.** Só dentro da ficha, aberto por `outro dia`. Dias em Geist 13px, alvo de 30px; o escolhido é um círculo de papel, hoje é cereja clara e o que passou é `--apoio-escuro`. A hora é opcional e fica ao lado.

**Pomodoro.** Janela com a peça à esquerda e o tempo em Geist 200 de 84px à direita. São duas peças: a ampulheta mostra o foco de agora (a areia de cima é o que falta, e o fio cereja só cai com o tempo correndo); o tomate mostra o ciclo, um quarto cheio por foco feito, e aparece antes de começar, na pausa e na coluna direita de Tarefas, onde a entrada é a mesma composição sem moldura: tomate à esquerda, tempo fino ao lado. No hover o tomate gira mais rápido, sem crescer. No iPhone a composição é a mesma, na folha e na faixa do fim de abertas. Ao começar, a ampulheta entra virando. O tempo só fica em cereja enquanto o foco corre.

**Criar e editar hábito.** Janela com o nome em 28px e as opções em linhas. O campo da frequência aparece só quando a escolha pede. Excluir fica à esquerda, em contorno cereja, com desfazer.

**Entrada.** No papel, sem janela: nome gigante, uma frase, o campo em pílula e a estrela na prancheta.

**Aviso.** Cápsula de tinta no alto, mono 12px, ponto claro e um botão. Dura 4,2s. Toda ação que apaga, conclui ou muda de lugar oferece `desfazer`.

## 10. Movimento

| Token | Curva | Uso |
|---|---|---|
| `--mola` | `cubic-bezier(.34, 1.56, .64, 1)` | mouse, clique, troca de estado |
| `--suave` | `cubic-bezier(.22, 1, .36, 1)` | entrada |
| `--corte` | `cubic-bezier(.7, 0, .2, 1)` | tinta que se espalha, troca de tela, letras que rolam |

- Entrada: sobe 22px e sai do desfoque de 8px, em .9s, com 70ms entre os elementos.
- Os números contam até o valor; 1,4s na entrada e .9s ao mudar.
- Toda animação respeita `prefers-reduced-motion`.
- Ficam sempre: abertura, estrela 3D, letras que rolam, faíscas e transição entre telas.

## 11. Estados e uso

**Regras; o que está marcado com ○ ainda não tem mockup.**

- **Vazio:** a peça aparece toda vazada e uma frase em serifa diz o que houve (`tudo feito por hoje`). Nunca uma área em branco. ○ para as peças.
- **Primeiro uso** ○: a mesma tela vazia, com a pílula dizendo o primeiro passo.
- **Sem rede:** nada trava. Uma linha em mono, em tinta, no pé da coluna de navegação. No web: `sem rede · tentando de novo`, e a mudança que não chegou ao servidor volta atrás com aviso. No iPhone: `sem rede · 3 para enviar`, porque lá a mudança fica guardada.
- **Erro:** aviso com o que aconteceu e um botão (`não salvou · sem rede`, `tentar de novo`). Cereja só se algo se perdeu ou foi recusado, como o token.
- **Carregando** ○: a abertura cobre a primeira carga. Depois dela, a tela mostra o que já tem, sem esqueleto cinza nem roda girando.
- **Foco do teclado:** contorno cereja de 2px, afastado 4px. Teclas `1` a `4` trocam de tela, `/` busca, `n` anota e `esc` fecha.
- **Alvo de clique:** no mínimo 24px. Quando o desenho é menor, a área clicável cresce sem aparecer.
- **Texto:** minúsculas nas legendas e frases curtas, em português do dia a dia. Botão diz a ação (`Lançar`, `Encerrar`), nunca `OK`.
- **Números:** `R$ 1.234,56` com menos de verdade (`−`), entrada com `+`, água em litros com vírgula, hora `18:30`, data `27 dez`.
- **Janela estreita:** funciona a partir de 1000px. Abaixo disso, vale o desenho do iPhone. ○
- **Desempenho:** peça fora da tela para. Parada sem mouse, 30 quadros por segundo; com pouca energia, fica imóvel. ○

## 12. Não fazer

- Painel lateral preto, tela de fundo preto no modo claro ou janela com textura, vidro ou sombra.
- Cartão branco com sombra, relevo, parafuso ou textura no conteúdo.
- Dois números gigantes ou duas peças na mesma tela.
- Água ou nível de líquido fora da Corpo, inclusive dentro de azulejo.
- Repetir em uma tela a peça de outra.
- Cereja como enfeite, ou verde para dinheiro que entra (é azul).
- Grade, eixo desenhado ou barra cheia em gráfico. A listra de `repeating-linear-gradient` que desenha as linhas verticais é permitida; degradê de cor, não.

## 13. iPhone

- Referência: `design/r30/ios` e, no código, `Compartilhado/Tema.swift`, `App/Pecas` e `App/Telas/Comum.swift`.
- Tela em papel; toda janela é uma folha em tinta (`Tom.escuro`), uma por vez, com título em mono e ×.
- Barra do pé: quatro miniaturas e a estrela no centro, que anota. Acima dela, a pílula e os redondos da tela; somem ao rolar para baixo.
- Lupa no topo de toda tela. O topo troca a data pelo resumo ao rolar.
- Aviso com desfazer: no topo, ou no pé da folha quando há folha aberta, sempre com espaço próprio, sem cobrir botão. Fica 6 s com desfazer e 3 s sem.
- Alvo de toque de 44 px. Peça que se arrasta só prende o dedo em cima do desenho; o resto da largura rola a página.
- Com Reduzir Movimento, as peças ficam paradas em uma pose inteira e a abertura não aparece.
- Ícone: a estrela em tinta sobre papel, sem fundo colorido.
- Widget, tela bloqueada e Dynamic Island usam a peça da tela a que pertencem, pequena e inteira. Movimento só quando o dado muda: a água sobe, a ficha vira, a moeda cai. O que conta tempo corre ao vivo.

## 14. Conferência antes de entregar

- [ ] Um número gigante, uma peça só dela e uma pílula.
- [ ] A peça se mexe parada, responde ao mouse, ao clique e à mudança do dado.
- [ ] A peça tem volume, linhas que seguem a forma e só os estados cheio e vazado, sem degradê nem sombra.
- [ ] A tela segue as nove lições da referência, e a peça não lembra a torre.
- [ ] Todo vermelho é agora ou atenção, e todo azul é algo que entra.
- [ ] Só cores, tamanhos, raios e espaços deste arquivo.
- [ ] Texto pequeno com contraste de 4,5 ou mais, no claro e no escuro.
- [ ] Nada cortado nem sobreposto em 1470 × 830, 1360 × 720 e 1200 × 760.
- [ ] Funciona pelo teclado e com movimento reduzido.
- [ ] Tem os estados vazio, sem rede e erro.
- [ ] Janelas, fichas e avisos seguem a seção 9.
