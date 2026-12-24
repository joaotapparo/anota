// verificar.mjs — testes de regressão dos mockups de design.
// Uso: node design/verificar.mjs [nomes...]   (precisa do Google Chrome; caminho alternativo em CHROME=...)
// Exemplo: node design/verificar.mjs Palco Painel
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { abrir } from "./navegador.mjs";

const aqui = path.dirname(fileURLToPath(import.meta.url));
let falhas = 0, cheques = 0;
const ok = (nome, passou, detalhe = "") => {
  cheques++;
  console.log(`${passou ? "ok   " : "FALHA"}  ${nome}${!passou && detalhe ? "  → " + detalhe : ""}`);
  if (!passou) falhas++;
};

// Regressão 17/12/2026: dois identificadores iguais em app.js quebravam a página inteira.
for (const arquivo of ["comum/nucleo.js", "r2/app.js", "r3/app.js", "r4/app.js", "r5/app.js", "r6/app.js", "r7/app.js", "r8/app.js", "r9/app.js", "ios/app.js"]) {
  try {
    execFileSync(process.execPath, ["--check", path.join(aqui, arquivo)], { stdio: "pipe" });
    ok(`${arquivo} sem erro de sintaxe`, true);
  } catch (e) {
    ok(`${arquivo} sem erro de sintaxe`, false, String(e.stderr || e.message).split("\n").slice(0, 3).join(" "));
  }
}

// Onde cada mockup guarda os mesmos elementos. Com isso uma única bateria de testes serve para todos.
const MARCA = `document.querySelector("#espelho mark")?.textContent ?? null`;
const TITULO_LISTA = `document.querySelector(".tarefa .titulo-tarefa")?.textContent ?? null`;
// Regressão 17/12/2026: a saída do bloco de foco ficava presa invisível depois de trocar de tarefa.
const FOCO = `(() => { const t = document.querySelector("#focoCorpo .foco-titulo"); return t ? t.textContent : null; })()`;
const MOCKUPS = {
  Console: {
    pasta: "r2", linha: ".tarefa",
    vista: v => `.aba[data-vista="${v}"]`, titulo: "#tituloTexto", andamento: "#andamento", ancora: ".grupo-topo",
    destaque: MARCA, primeiroTitulo: TITULO_LISTA,
    emFeitas: id => `!!document.querySelector('[data-grupo="feitas"] .tarefa[data-id="${id}"]')`,
    tema: { tecla: ["2", "Digit2", 50], atributo: "pele", esperado: "terminal" },
    aoAbrir: ({ esperar }) => esperar(`document.querySelectorAll(".linha-log").length >= 3`),
    aoAbrirNome: "boot registrado no console",
    aposConcluir: ({ esperar }) => esperar(`(() => { const e = document.querySelector(".linha-log.ok .texto-log"); return !!e && e.scrollWidth <= e.clientWidth + 1 && e.textContent.includes("Responder review do PR do pipeline"); })()`, 5000),
    aposConcluirNome: "console mostra o nome inteiro da tarefa",
  },
  "Console com foco": {
    pasta: "r5", linha: ".tarefa",
    vista: v => `.aba[data-vista="${v}"]`, titulo: "#tituloTexto", andamento: "#andamento", ancora: ".grupo-topo",
    destaque: MARCA, primeiroTitulo: TITULO_LISTA,
    emFeitas: id => `!!document.querySelector('[data-grupo="feitas"] .tarefa[data-id="${id}"]')`,
    tema: { tecla: ["2", "Digit2", 50], atributo: "pele", esperado: "sinal", acento: "#E4002B" },
    aoAbrir: ({ esperar }) => esperar(`document.querySelectorAll(".linha-log").length >= 3`),
    aoAbrirNome: "boot registrado no console",
    aposConcluir: ({ esperar }) => esperar(`(() => { const e = document.querySelector(".linha-log.ok .texto-log"); return !!e && e.scrollWidth <= e.clientWidth + 1 && e.textContent.includes("Responder review do PR do pipeline"); })()`, 5000),
    aposConcluirNome: "console mostra o nome inteiro da tarefa",
    foco: FOCO,
  },
  Ficha: {
    pasta: "r6", linha: ".tarefa",
    vista: v => `.aba[data-vista="${v}"]`, titulo: "#tituloTexto", andamento: "#andamento", ancora: ".grupo-topo",
    destaque: MARCA, primeiroTitulo: TITULO_LISTA,
    emFeitas: id => `!!document.querySelector('[data-grupo="feitas"] .tarefa[data-id="${id}"]')`,
    tema: { tecla: ["2", "Digit2", 50], atributo: "pele", esperado: "sinal", acento: "#E4002B" },
    foco: FOCO,
    aposCapturar: { nome: "o aviso da captura oferece desfazer", condicao: `!document.querySelector("#aviso").hidden && /capturada/.test(document.querySelector("#aviso").textContent) && !!document.querySelector("#aviso button")` },
  },
  Modulos: {
    pasta: "r7", linha: ".tarefa",
    vista: v => `.aba[data-vista="${v}"]`, titulo: "#tituloTexto", andamento: "#andamento", ancora: ".grupo-topo",
    destaque: MARCA, primeiroTitulo: TITULO_LISTA,
    emFeitas: id => `!!document.querySelector('[data-grupo="feitas"] .tarefa[data-id="${id}"]')`,
    tema: { tecla: ["2", "Digit2", 50], atributo: "pele", esperado: "sinal", acento: "#E4002B" },
    foco: FOCO,
    aposCapturar: { nome: "o aviso da captura oferece desfazer", condicao: `!document.querySelector("#aviso").hidden && /capturada/.test(document.querySelector("#aviso").textContent) && !!document.querySelector("#aviso button")` },
  },
  Modulos8: {
    pasta: "r8", linha: ".tarefa",
    vista: v => `.aba[data-vista="${v}"]`, titulo: "#tituloTexto", andamento: "#andamento", ancora: ".grupo-topo",
    destaque: MARCA, primeiroTitulo: TITULO_LISTA,
    emFeitas: id => `!!document.querySelector('[data-grupo="feitas"] .tarefa[data-id="${id}"]')`,
    tema: { tecla: ["2", "Digit2", 50], atributo: "pele", esperado: "sinal", acento: "#E4002B" },
    foco: FOCO,
    aposCapturar: { nome: "o aviso da captura oferece desfazer", condicao: `!document.querySelector("#aviso").hidden && /capturada/.test(document.querySelector("#aviso").textContent) && !!document.querySelector("#aviso button")` },
  },
  Modulos9: {
    pasta: "r9", linha: ".tarefa",
    vista: v => `.aba[data-vista="${v}"]`, titulo: "#tituloTexto", andamento: "#andamento", ancora: ".grupo-topo",
    destaque: MARCA, primeiroTitulo: TITULO_LISTA,
    emFeitas: id => `!!document.querySelector('[data-grupo="feitas"] .tarefa[data-id="${id}"]')`,
    tema: { tecla: ["2", "Digit2", 50], atributo: "pele", esperado: "sinal", acento: "#E4002B" },
    foco: FOCO,
    aposCapturar: { nome: "o aviso da captura oferece desfazer", condicao: `!document.querySelector("#aviso").hidden && /capturada/.test(document.querySelector("#aviso").textContent) && !!document.querySelector("#aviso button")` },
    entrarEm: "tarefas",
    aposVista: { nome: "trocar de vista mantém o módulo tarefas aceso", condicao: `document.querySelector('#modulos .aba.is-ativa')?.dataset.modulo === "tarefas"` },
  },
  Palco: {
    pasta: "r3", linha: ".tarefa",
    vista: v => `.ligacao[data-vista="${v}"]`, titulo: "#titulo", andamento: "#andamento", ancora: ".grupo-topo",
    destaque: MARCA, primeiroTitulo: TITULO_LISTA,
    emFeitas: id => `!!document.querySelector('[data-grupo="feitas"] .tarefa[data-id="${id}"]')`,
    tema: { tecla: ["i", "KeyI", 73], atributo: "modo", esperado: "claro" },
    foco: FOCO,
  },
  Painel: {
    pasta: "r4", linha: ".linha",
    vista: v => `.aba[data-vista="${v}"]`, titulo: "#titulo", andamento: "#andamento", ancora: ".separador",
    destaque: `[...document.querySelectorAll("#espelho i.realce")].map(i => i.textContent).join("")`,
    primeiroTitulo: `[...document.querySelectorAll(".linha .titulo")][0]?.querySelectorAll("i") ? [...[...document.querySelectorAll(".linha .titulo")][0].querySelectorAll("i")].map(i => i.textContent).join("").trim() : null`,
    // No quadro, o separador do grupo é irmão das linhas, não pai.
    emFeitas: id => `(() => { const el = document.querySelector('.linha[data-id="${id}"]'); if (!el) return false; let a = el.previousElementSibling; while (a && !a.dataset.grupo) a = a.previousElementSibling; return a?.dataset.grupo === "feitas"; })()`,
    tema: { tecla: ["2", "Digit2", 50], atributo: "pele", esperado: "branca" },
  },
};

const selecionada = m => `document.querySelector("${m.linha}.is-sel")?.dataset.id ?? null`;

async function bateria(nome, m) {
  console.log(`\n— ${nome} —`);
  const aba = await abrir("file://" + path.join(aqui, m.pasta, "index.html"));
  const { js, dormir } = aba;
  const sel = s => JSON.stringify(s);
  const conta = () => js(`document.querySelectorAll(${sel(m.linha)}).length`);
  const texto = seletor => js(`document.querySelector(${sel(seletor)})?.textContent ?? null`);
  const esperar = async (condicao, ms = 3000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) { if (await js(condicao)) return true; await dormir(100); }
    return false;
  };
  const assentar = () => esperar("window.Anota && Anota.pendentes === 0", 8000);
  try {
    if (m.entrarEm) {
      await esperar(`window.Anota && Anota.pendentes === 0 && document.documentElement.dataset.pronto === "1" && document.querySelector("#boot").hidden`, 10000);
      await aba.clicar(`#modulos [data-modulo="${m.entrarEm}"]`);
      await esperar(`document.querySelector("#tituloTexto").textContent === "hoje" && document.querySelector("#modulos .aba.is-ativa")?.dataset.modulo === ${JSON.stringify(m.entrarEm)}`, 4000);
    }
    ok("abertura concluída", (await esperar(`window.Anota && Anota.pendentes === 0 && document.documentElement.dataset.pronto === "1"`, 10000)) && (await assentar()));
    // Regressão 17/12/2026: a linha de destaque do bloco de foco voltava a largura zero depois da animação.
    if (m.foco) ok("o bloco de foco mostra uma tarefa ao abrir", (await esperar(`!!${m.foco} && getComputedStyle(document.querySelector("#focoCorpo")).opacity === "1"`, 4000)) && (await esperar(`(() => { const l = document.querySelector("#focoCorpo .foco-linha"); return !l || getComputedStyle(l).transform !== "matrix(0, 0, 0, 1, 0, 0)"; })()`, 4000)));
    if (m.aoAbrir) ok(m.aoAbrirNome, await m.aoAbrir({ esperar }));
    ok("vista inicial é hoje", await texto(m.titulo) === "hoje", await texto(m.titulo));
    ok("8 tarefas na vista hoje", await conta() === 8, String(await conta()));
    ok("relógio anda", await esperar(`document.querySelector("#relogio").dataset.hora !== "00:00:00"`));

    // Espera a entrada terminar para medir a posição da lista sem o deslocamento da animação.
    await esperar("document.getAnimations().every(a => a.playState !== 'running' || a.effect.getTiming().iterations === Infinity)", 6000);
    const topoAntes = await js(`document.querySelector(${sel(m.ancora)})?.getBoundingClientRect().top`);
    await aba.clicar('[data-alternar="t1"]');
    ok("concluir aplica o estado visual", await esperar(`document.querySelector('${m.linha}[data-id="t1"]')?.classList.contains("is-feita")`, 4000));
    ok("concluir move para o grupo de concluídas", await esperar(m.emFeitas("t1"), 4000));
    if (m.aposConcluir) ok(m.aposConcluirNome, await m.aposConcluir({ esperar }));
    ok("andamento vai a 3/8", await texto(m.andamento) === "3/8", await texto(m.andamento));
    ok("aviso com desfazer aparece", await esperar(`!document.querySelector("#aviso").hidden && !!document.querySelector("#aviso button")`, 2000));
    const topoDepois = await js(`document.querySelector(${sel(m.ancora)})?.getBoundingClientRect().top`);
    ok("aviso não empurra a lista", topoDepois === topoAntes, `${topoAntes} → ${topoDepois}`);
    await dormir(700);
    await aba.clicar("#aviso button");
    ok("desfazer restaura a tarefa", await esperar(`document.querySelector('${m.linha}[data-id="t1"]') && !document.querySelector('${m.linha}[data-id="t1"]').classList.contains("is-feita")`, 4000) && (await assentar()));
    ok("andamento volta a 2/8", await texto(m.andamento) === "2/8", await texto(m.andamento));

    await aba.clicar(m.vista("inbox"));
    ok("vista inbox com 5 tarefas", (await esperar(`document.querySelectorAll(${sel(m.linha)}).length === 5 && document.querySelector(${sel(m.titulo)}).textContent === "inbox"`, 4000)) && (await assentar()), String(await conta()));
    if (m.aposVista) ok(m.aposVista.nome, await js(m.aposVista.condicao), String(await js(m.aposVista.condicao)));
    ok("aba mostra a contagem da inbox", await texto('[data-conta="inbox"]') === "05", await texto('[data-conta="inbox"]'));

    await aba.clicar('[data-mover="i1"][data-destino="trabalho"]');
    ok("triagem tira a tarefa da inbox", (await esperar(`document.querySelectorAll(${sel(m.linha)}).length === 4`, 4000)) && (await assentar()), String(await conta()));
    ok("triagem conta na área de destino", await texto('[data-conta="area:trabalho"]') === "04", await texto('[data-conta="area:trabalho"]'));

    await aba.clicar("#entrada");
    await aba.digitar("anota \"ligar para a banca amanhã 9h\"");
    await dormir(200);
    ok("parser reconhece amanhã 9h", await texto("#analise") === "amanhã · 09:00", await texto("#analise"));
    ok("parser destaca o trecho da data", await js(m.destaque) === "amanhã 9h", String(await js(m.destaque)));
    await aba.tecla("Enter", "Enter", 13, "\r");
    ok("captura com data futura vai para a inbox", (await esperar(`document.querySelectorAll(${sel(m.linha)}).length === 5 && document.querySelector("#entrada").value === ""`, 4000)) && (await assentar()));
    ok("título capturado sai sem aspas nem o prefixo", await js(m.primeiroTitulo) === "ligar para a banca", String(await js(m.primeiroTitulo)));
    // Na rodada 6 a captura avisa com desfazer, como no web; antes, o retorno ficava na linha de comando.
    if (m.aposCapturar) ok(m.aposCapturar.nome, await esperar(m.aposCapturar.condicao, 4000), await texto("#aviso"));
    else ok("retorno da captura aparece na linha de comando", await esperar(`document.querySelector("#analise").textContent.startsWith("✓") && document.querySelector("#aviso").hidden`, 2000), await texto("#analise"));
    ok("campo segue pronto para a próxima captura", await js(`document.activeElement.id === "entrada"`));

    await aba.digitar("anota \"pagar o boleto hoje 15h\"");
    ok("parser reconhece hoje 15h", await texto("#analise") === "hoje · 15:00", await texto("#analise"));
    await aba.tecla("Enter", "Enter", 13, "\r");
    await aba.clicar(m.vista("hoje"));
    ok("captura com data de hoje entra na lista Hoje", (await esperar(`[...document.querySelectorAll(${sel(m.linha)})].some(l => l.textContent.includes("pagar o boleto") && l.textContent.includes("15:00"))`, 5000)) && (await assentar()));

    await aba.clicar(m.titulo);
    await aba.tecla("n", "KeyN", 78);
    ok("atalho N foca a captura", await js(`document.activeElement.id === "entrada"`));
    await aba.tecla("Escape", "Escape", 27);
    ok("Escape solta a captura", await js(`document.activeElement.id !== "entrada"`));
    await aba.acordar();
    ok("a página segue viva depois de Escape", await esperar(`document.visibilityState === "visible"`, 2000));

    const antes = await js(selecionada(m));
    const focoAntes = m.foco ? await js(m.foco) : null;
    await aba.tecla("ArrowDown", "ArrowDown", 40);
    ok("setas navegam pela lista", await js(selecionada(m)) !== antes);
    if (m.foco) {
      ok("a tarefa em destaque acompanha a seleção", (await esperar(`${m.foco} !== ${JSON.stringify(focoAntes)}`, 4000)) && (await esperar(`getComputedStyle(document.querySelector("#focoCorpo")).opacity === "1"`, 3000)));
      const selecao = await js(selecionada(m));
      const c = await aba.centro(`${m.linha}[data-id="t5"] .titulo-tarefa`);
      await aba.mover(c.x, c.y);
      ok("passar o mouse prévia outra tarefa sem trocar a seleção", (await esperar(`(document.querySelector("#focoCorpo .foco-titulo")?.textContent ?? "") === "Comprar café e filtros"`, 4000)) && (await js(selecionada(m)) === selecao));
      await aba.mover(5, 5);
    }

    const [tecla, codigo, vk] = m.tema.tecla;
    await aba.tecla(tecla, codigo, vk);
    ok("troca o tema pelo teclado", await esperar(`document.documentElement.dataset.${m.tema.atributo} === "${m.tema.esperado}"`, 3000));
    if (m.tema.acento) {
      await dormir(900);
      ok("a paleta aplica a cor de destaque certa", await js(`getComputedStyle(document.documentElement).getPropertyValue("--acento").trim()`) === m.tema.acento, String(await js(`getComputedStyle(document.documentElement).getPropertyValue("--acento").trim()`)));
    }
  } finally {
    ok("nenhum erro no console durante tudo isso", aba.erros.length === 0, [...new Set(aba.erros)].slice(0, 4).join(" | "));
    aba.fechar();
  }
}

// Rodada 4: iOS e widgets. Um estado só para todas as telas, então cada ação é conferida em mais de um lugar.
async function bateriaIos() {
  console.log("\n— iOS —");
  const aba = await abrir("file://" + path.join(aqui, "ios", "index.html"), { largura: 1500, altura: 1000 });
  const { js, dormir } = aba;
  const esperar = async (condicao, ms = 3000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) { if (await js(condicao)) return true; await dormir(100); }
    return false;
  };
  const T = (tela, s = "") => `.tela[data-tela="${tela}"] ${s}`.trim();
  const ver = async s => { await js(`document.querySelector(${JSON.stringify(s)})?.scrollIntoView({ block: "center" })`); await dormir(250); };
  const clicar = async s => { await ver(s); await aba.clicar(s); };
  const arrastar = async (s, dx) => { await ver(s); await aba.arrastar(s, dx); };
  const texto = s => js(`document.querySelector(${JSON.stringify(s)})?.textContent ?? null`);
  const linhas = tela => js(`document.querySelectorAll('${T(tela, ".linha")}').length`);
  const feita = (tela, id) => `!!document.querySelector('${T(tela, `.linha[data-id="${id}"]`)}')?.classList.contains("is-feita")`;
  const calmo = () => esperar("window.Anota && Anota.pendentes === 0", 4000);
  try {
    ok("abertura concluída", await esperar(`document.documentElement.dataset.pronto === "1"`, 10000));
    ok("dez telas de iPhone", await js(`document.querySelectorAll(".tela").length`) === 10);
    ok("abre na paleta maré", await js(`document.documentElement.dataset.pele`) === "mare");
    ok("hoje com 8 tarefas", await linhas("hoje") === 8, String(await linhas("hoje")));
    ok("andamento começa em 2/8", await texto(T("hoje", "[data-andamento]")) === "2/8");
    ok("relógio do hoje anda", await esperar(`(document.querySelector('${T("hoje", "[data-relogio]")}')?.dataset.hora ?? "00:00:00") !== "00:00:00"`));

    await clicar(T("hoje", '[data-alternar="t1"]'));
    ok("caixa conclui no app", await esperar(feita("hoje", "t1"), 3000) && (await calmo()));
    ok("andamento vai a 3/8", await texto(T("hoje", "[data-andamento]")) === "3/8", await texto(T("hoje", "[data-andamento]")));
    ok("widget pequeno acompanha o app", await texto(T("inicio", '[data-w="abertas"]')) === "05", await texto(T("inicio", '[data-w="abertas"]')));
    ok("tela bloqueada acompanha o app", await texto(T("bloqueio", "[data-bl-feitas]")) === "3/8");
    ok("aviso com desfazer aparece", await esperar(`!!document.querySelector('${T("hoje", ".aviso-ios button")}')`, 2000));

    await clicar(T("inicio", '[data-w-alternar="t3"]'));
    ok("widget grande marca feito e o app vê", await esperar(feita("hoje", "t3"), 3000) && (await calmo()));
    ok("o widget tira a tarefa feita da lista", !(await js(`!!document.querySelector('${T("inicio", '[data-w-item="t3"]')}')`)));

    await arrastar(T("hoje", '.linha[data-id="t4"] .titulo-linha'), 150);
    ok("arrastar para a direita conclui", await esperar(feita("hoje", "t4"), 3000) && (await calmo()));
    await arrastar(T("hoje", '.linha[data-id="t5"] .titulo-linha'), -150);
    ok("arrastar para a esquerda adia e tira do hoje", (await esperar(`!document.querySelector('${T("hoje", '.linha[data-id="t5"]')}')`, 3000)) && (await calmo()));
    ok("um toque curto não conclui", await (async () => { await clicar(T("hoje", '.linha[data-id="t6"] .titulo-linha')); await dormir(600); return !(await js(feita("hoje", "t6"))); })());
    ok("o toque manda a tarefa ao foco", await esperar(`document.querySelector('${T("foco", "[data-foco-titulo]")}')?.textContent === "Lição 4 do curso de SwiftUI"`, 3000));

    ok("inbox com 5 tarefas", await linhas("inbox") === 5);
    const antes = Number(await js(`parseInt(document.querySelector('${T("areas", '[data-conta-area="trabalho"]')}').textContent)`));
    await arrastar(T("inbox", '.linha[data-id="i1"] .titulo-linha'), -200);
    ok("arrastar abre os códigos de área", await esperar(`document.querySelector('${T("inbox", '.linha[data-id="i1"]')}').classList.contains("aberta")`, 2000));
    await dormir(500);
    await clicar(T("inbox", '[data-mover="i1"][data-destino="trabalho"]'));
    ok("triagem tira da inbox", (await esperar(`document.querySelectorAll('${T("inbox", ".linha")}').length === 4`, 3000)) && (await calmo()));
    ok("triagem conta na área", Number(await js(`parseInt(document.querySelector('${T("areas", '[data-conta-area="trabalho"]')}').textContent)`)) === antes + 1);
    ok("aba da inbox mostra 04", await texto(T("hoje", '[data-bolha="inbox"]')) === "04");

    await clicar(T("hoje", ".comando-ios input"));
    await aba.digitar("pagar o boleto hoje 15h");
    await dormir(200);
    ok("captura destaca o trecho da data", await texto(T("hoje", ".espelho mark")) === "hoje 15h", await texto(T("hoje", ".espelho mark")));
    ok("captura mostra a leitura", await texto(T("hoje", ".analise-ios")) === "hoje · 15:00", await texto(T("hoje", ".analise-ios")));
    await aba.tecla("Enter", "Enter", 13, "\r");
    ok("captura de hoje entra no hoje", await esperar(`[...document.querySelectorAll('${T("hoje", ".linha")}')].some(l => l.textContent.includes("pagar o boleto") && l.textContent.includes("15:00"))`, 3000));
    await js("document.activeElement.blur()");

    await clicar(T("ajustes", "[data-aviao]"));
    ok("modo avião mostra offline", await esperar(`document.querySelector('${T("hoje")}').classList.contains("offline")`, 2000));
    await clicar(T("hoje", '[data-alternar="t2"]'));
    ok("offline a ação entra na fila", (await esperar(`AnotaIos.fila().length === 1`, 3000)) && (await calmo()));
    await clicar(T("ajustes", "[data-aviao]"));
    ok("voltar a rede esvazia a fila", await esperar(`AnotaIos.fila().length === 0 && !document.querySelector('${T("hoje")}').classList.contains("offline")`, 4000));

    ok("a folha de captura demonstra o parser", await esperar(`!!document.querySelector('${T("captura", "[data-demo-campo] mark")}')`, 8000));
    await aba.tecla("2", "Digit2", 50);
    ok("tecla 2 troca para a paleta sinal", await esperar(`document.documentElement.dataset.pele === "sinal"`, 2000));
    await clicar('[data-variante="palco"]');
    ok("variante palco no widget pequeno", await esperar(`!!document.querySelector('${T("inicio", ".w-palco")}')`, 2000));
  } finally {
    ok("nenhum erro no console durante tudo isso", aba.erros.length === 0, [...new Set(aba.erros)].slice(0, 4).join(" | "));
    aba.fechar();
  }
}

// Rodada 6: a ficha de foco. A tarefa selecionada abre editável; passar o mouse continua sendo só prévia.
async function bateriaFicha() {
  console.log("\n— Ficha · edição —");
  const aba = await abrir("file://" + path.join(aqui, "r6", "index.html"));
  const { js, dormir } = aba;
  const esperar = async (condicao, ms = 3000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) { if (await js(condicao)) return true; await dormir(100); }
    return false;
  };
  const texto = seletor => js(`document.querySelector(${JSON.stringify(seletor)})?.textContent ?? null`);
  const conta = () => js(`document.querySelectorAll(".tarefa").length`);
  const sel = () => js(`document.querySelector(".tarefa.is-sel")?.dataset.id ?? null`);
  const titulo = () => texto("#focoCorpo .foco-titulo");
  const grupoDe = id => `document.querySelector('.tarefa[data-id="${id}"]')?.closest(".grupo")?.querySelector(".grupo-topo")?.textContent ?? ""`;
  const ativo = () => js("(() => { const a = document.activeElement; return a ? (a.id || a.className || a.tagName) : null; })()");
  const aviso = () => texto("#aviso");
  const confere = async (nome, passou) => ok(nome, passou, passou ? "" : String(await estadoDoPainel()));
  const estadoDoPainel = () => js(`JSON.stringify({ linhas: [...document.querySelectorAll(".tarefa")].map(l => l.dataset.id).join(" "), vista: estado.vista, sel: estado.sel, focoId, editando: estado.editando, titulo: document.querySelector("#focoCorpo .foco-titulo")?.textContent, acesos: [...document.querySelectorAll("#focoCorpo .chip.is-on")].map(c => c.textContent), leitura: document.querySelector("#quandoLeitura")?.textContent, campo: document.querySelector("#quandoEntrada")?.value ?? null, aviso: document.querySelector("#aviso").hidden ? null : document.querySelector("#aviso").textContent, ativo: document.activeElement?.id || document.activeElement?.className || document.activeElement?.tagName })`);
  // O aviso entra deslizando (450 ms); clicar antes acerta o fundo do aviso, que só fecha.
  const desfazer = async () => { await dormir(650); await aba.clicar("#aviso button"); await esperar('document.querySelector("#aviso").hidden', 2000); };
  const soltar = () => js("document.activeElement.blur()");
  const escrever = valor => js(`(() => { const c = document.activeElement; c.value = ${JSON.stringify(valor)}; c.dispatchEvent(new Event("input", { bubbles: true })); return true; })()`);
  const naLista = async id => { await aba.clicar(`.tarefa[data-id="${id}"] .titulo-tarefa`); await esperar(`!document.querySelector("#focoCorpo").inert && document.querySelector("#focoCorpo .ficha-foco") && !!document.querySelector('#focoCorpo [data-concluir="${id}"], #focoCorpo [data-reabrir="${id}"]')`, 5000); };
  // A troca de foco tem uma transição de 160 ms em que o painel fica inerte: esperar antes de clicar.
  const noFoco = async seletor => { await esperar(`!document.querySelector("#focoCorpo").inert && document.getAnimations().every(a => a.playState !== "running" || a.effect.getTiming().iterations === Infinity) && !!document.querySelector(${JSON.stringify("#focoCorpo " + seletor)})`, 6000); await aba.clicar(`#focoCorpo ${seletor}`); };
  const fichaDe = async (id, nome) => (await esperar(`!document.querySelector("#focoCorpo").inert && document.querySelectorAll("#focoCorpo .ficha-foco").length === 1 && document.querySelector("#focoCorpo .foco-titulo")?.textContent === ${JSON.stringify(nome)}`, 5000)) && (await js(`document.querySelector(".tarefa.is-sel")?.dataset.id === ${JSON.stringify(id)}`)) === true;
  const enter = () => aba.tecla("Enter", "Enter", 13, "\r");
  const escape = () => aba.tecla("Escape", "Escape", 27);
  const dois = n => String(n).padStart(2, "0");
  try {
    // A cortina de abertura cobre a página por mais 650 ms depois de pronta: esperar sair antes de clicar.
    await confere("abertura concluída", await esperar('window.Anota && Anota.pendentes === 0 && document.documentElement.dataset.pronto === "1" && document.querySelector("#boot").hidden && document.querySelectorAll("#focoCorpo .ficha-foco").length === 1', 10000));
    await confere("a ficha abre na tarefa selecionada", (await sel()) === "t3" && (await titulo()) === "Fechar proposta da consultoria");
    await confere("a ficha mostra nota, quando, onde, repete e fixar", await js(`(() => { const q = s => !!document.querySelector("#focoCorpo " + s); return q(".nota-caixa") && q("#quandoEntrada") && q('.chip.is-on[data-dias="0"]') && q('.chip.is-on[data-destino="trabalho"]') && q('.chip.is-on[data-valor=""]') && q("[data-fixar]:not(.is-on)") && !q(".foco-dica"); })()`));

    const c5 = await aba.centro('.tarefa[data-id="t5"] .titulo-tarefa');
    await aba.mover(c5.x, c5.y);
    await confere("passar o mouse mostra só a prévia, sem campos", (await esperar('document.querySelector("#focoCorpo .foco-titulo")?.textContent === "Comprar café e filtros"', 4000)) && (await js('!document.querySelector("#focoCorpo .ficha-foco") && !document.querySelector("#focoCorpo input, #focoCorpo textarea, #focoCorpo .chip")')) && (await sel()) === "t3");
    await aba.mover(5, 5);
    await confere("tirar o mouse volta à ficha da seleção", await esperar('document.querySelectorAll("#focoCorpo .ficha-foco").length === 1 && document.querySelector("#focoCorpo .foco-titulo")?.textContent === "Fechar proposta da consultoria"', 4000));

    await naLista("t1");
    await confere("clicar fixa a ficha noutra tarefa", await fichaDe("t1", "Responder review do PR do pipeline"));

    await noFoco(".foco-titulo");
    await confere("clicar no título abre a edição", (await ativo()) === "foco-titulo-input");
    await escrever("Responder review do PR (hoje)");
    await enter();
    await confere("enter salva o título novo e avisa que salvou", (await esperar('document.querySelector("#focoCorpo .foco-titulo")?.textContent === "Responder review do PR (hoje)"', 4000)) && (await texto('.tarefa[data-id="t1"] .titulo-tarefa')) === "Responder review do PR (hoje)" && (await js('!document.querySelector(".foco-titulo-input") && !document.querySelector("#focoSalvo").hidden')));
    await noFoco(".foco-titulo");
    await escrever("lixo");
    await escape();
    await confere("escape cancela a edição do título", (await esperar('!document.querySelector(".foco-titulo-input")', 3000)) && (await titulo()) === "Responder review do PR (hoje)");
    await noFoco(".foco-titulo");
    await escrever("   ");
    await enter();
    await confere("título vazio não salva", (await esperar('!document.querySelector(".foco-titulo-input")', 3000)) && (await titulo()) === "Responder review do PR (hoje)");

    await noFoco(".nota-caixa");
    await confere("clicar na nota abre a edição", (await ativo()) === "TEXTAREA" && (await js('document.activeElement.getAttribute("aria-label") === "Nota da tarefa"')));
    await escrever("Ligar primeiro.\nReferência https://exemplo.com/x?y=1&z=2 e #urgente");
    await soltar();
    await confere("sair da nota salva, com link e #tag realçados", (await esperar(`!!document.querySelector('#focoCorpo .nota-caixa a[href="https://exemplo.com/x?y=1&z=2"]') && document.querySelector("#focoCorpo .nota-caixa .tag")?.textContent === "#urgente"`, 4000)) && (await js(`!!document.querySelector('.tarefa[data-id="t1"] [title="Tem nota"]')`)));
    // Clique sintético: no meio desta nota há um link, e clicar nele deve abrir o link, não a edição.
    await js('document.querySelector("#focoCorpo .nota-caixa").click()');
    await confere("clicar na nota fora do link abre a edição", (await ativo()) === "TEXTAREA");
    await escrever("");
    await soltar();
    await confere("nota apagada volta ao convite e a linha perde o ícone", (await esperar('document.querySelector("#focoCorpo .nota-caixa")?.classList.contains("vazia") && document.querySelector("#focoCorpo .nota-caixa")?.textContent === "+ adicionar nota"', 4000)) && (await js(`!document.querySelector('.tarefa[data-id="t1"] [title="Tem nota"]')`)));
    await naLista("t5");
    await confere("tarefa sem nota mostra o convite", await esperar('document.querySelector("#focoCorpo .nota-caixa")?.classList.contains("vazia")', 4000));
    await noFoco(".nota-caixa");
    await escrever("Marcar no mercado");
    await soltar();
    await confere("nota nova salva e a linha ganha o ícone", (await esperar('document.querySelector("#focoCorpo .nota-caixa")?.textContent === "Marcar no mercado"', 4000)) && (await js(`!!document.querySelector('.tarefa[data-id="t5"] [title="Tem nota"]')`)));

    await naLista("t3");
    const totalHoje = await conta();
    await noFoco('.chip[data-quando="t3"][data-dias="1"]');
    await confere("chip amanhã tira a tarefa de hoje e avisa", (await esperar(`!document.querySelector('.tarefa[data-id="t3"]')`, 4000)) && (await conta()) === totalHoje - 1 && /amanhã · 14:00/.test(await aviso()) && (await sel()) !== "t3");
    await desfazer();
    await confere("desfazer a data traz a tarefa de volta", (await esperar(`!!document.querySelector('.tarefa[data-id="t3"]')`, 4000)) && (await conta()) === totalHoje);

    await aba.clicar('.aba[data-vista="area:pessoal"]');
    await confere("na área a ficha abre na primeira tarefa aberta", await fichaDe("t2", "Renovar plano de saúde"));
    await confere("data fora dos atalhos deixa os chips apagados", (await js(`!document.querySelector("#focoCorpo .chip.is-on[data-quando]")`)) && (await texto("#quandoLeitura")) === "ter · atrasada");
    await noFoco('.chip[data-quando="t2"][data-dias="0"]');
    await confere("chip hoje mantém a tarefa na área e acende", (await esperar(`!!document.querySelector('#focoCorpo .chip.is-on[data-dias="0"]')`, 4000)) && /com data hoje/.test(await js(grupoDe("t2"))) && /hoje/.test(await texto('.tarefa[data-id="t2"]')) && (await js('!document.querySelector("#focoSalvo").hidden')));
    await noFoco('.chip[data-quando="t2"][data-dias=""]');
    await confere("chip sem data muda o grupo da tarefa", (await esperar(`/sem data/.test(${grupoDe("t2")})`, 4000)) && (await texto("#quandoLeitura")) === "sem data");
    await aba.clicar("#quandoEntrada");
    await aba.digitar("sexta 15h");
    await confere("o campo de data lê a expressão", ((await js("new Date().getDay()")) === 4 ? /^amanhã · 15:00$/ : /^sex \d{2} · 15:00$/).test(await texto("#quandoLeitura")) && (await js('document.querySelector("#quandoLeitura").classList.contains("ok")')));
    await enter();
    await confere("enter aplica a data escrita", (await esperar(`/agendadas/.test(${grupoDe("t2")}) && document.querySelector('.tarefa[data-id="t2"]')?.textContent.includes("15:00")`, 4000)) && (await texto("#quandoLeitura")).endsWith("15:00"));

    await naLista("t11");
    await aba.clicar("#quandoEntrada");
    await aba.digitar("15h");
    await confere("só a hora marca para hoje", (await texto("#quandoLeitura")) === "hoje · 15:00");
    await enter();
    await confere("a tarefa sem data vai para o grupo de hoje", (await esperar(`/com data hoje/.test(${grupoDe("t11")})`, 4000)) && (await js(`!!document.querySelector('#focoCorpo .chip[data-dias="semhora"]')`)));
    await noFoco('.chip[data-quando="t11"][data-dias="semhora"]');
    await confere("sem hora tira o horário e mantém o dia", (await esperar(`!document.querySelector('.tarefa[data-id="t11"]')?.textContent.includes("15:00") && !document.querySelector('#focoCorpo .chip[data-dias="semhora"]')`, 4000)) && (await texto("#quandoLeitura")) === "hoje · sem hora");
    await aba.clicar("#quandoEntrada");
    await aba.digitar("banana");
    await confere("expressão que não é data é recusada", (await texto("#quandoLeitura")) === "não entendi" && (await js('document.querySelector("#quandoLeitura").classList.contains("erro")')));
    await enter();
    await confere("enter numa expressão recusada não muda nada", (await texto("#quandoLeitura")) === "não entendi");
    await escape();
    await confere("escape limpa o campo de data", (await js('document.querySelector("#quandoEntrada")?.value')) === "");

    await noFoco('.chip[data-quando="t11"][data-dias=""]');
    const pessoal = await texto('[data-conta="area:pessoal"]');
    const compras = await texto('[data-conta="area:compras"]');
    await noFoco('.chip[data-onde="t11"][data-destino="compras"]');
    await confere("mover pela ficha tira a tarefa da área", (await esperar(`!document.querySelector('.tarefa[data-id="t11"]') && document.querySelector('[data-conta="area:compras"]')?.textContent === "${dois(Number(compras) + 1)}"`, 4000)) && /movida para Compras/.test(await aviso()));
    await desfazer();
    await confere("desfazer a mudança devolve a tarefa", (await esperar(`!!document.querySelector('.tarefa[data-id="t11"]') && document.querySelector('[data-conta="area:pessoal"]')?.textContent === "${pessoal}"`, 4000)));
    await naLista("t10");
    await noFoco('.chip[data-onde="t10"][data-destino="inbox"]');
    await confere("mover para a inbox", (await esperar(`!document.querySelector('.tarefa[data-id="t10"]')`, 4000)) && /movida para inbox/.test(await aviso()));
    await desfazer();

    await confere("repete começa em não", await js(`!!document.querySelector('#focoCorpo .chip.is-on[data-repete="t10"][data-valor=""]')`));
    await noFoco('.chip[data-repete="t10"][data-valor="semanal"]');
    await confere("repete semanal acende e a linha ganha o ícone", (await esperar(`!!document.querySelector('#focoCorpo .chip.is-on[data-repete="t10"][data-valor="semanal"]') && !!document.querySelector('.tarefa[data-id="t10"] [title="Repete semanal"]')`, 4000)) && /repete semanal/.test(await texto("#focoCorpo .foco-olho")));
    await noFoco('.chip[data-repete="t10"][data-valor=""]');
    await confere("repete não remove o ícone", await esperar(`!document.querySelector('.tarefa[data-id="t10"] [title^="Repete"]')`, 4000));
    await noFoco('.chip[data-quando="t10"][data-dias=""]');
    await noFoco('.chip[data-fixar="t10"]');
    await confere("fixar no hoje acende e a linha mostra hoje", (await esperar(`!!document.querySelector('#focoCorpo .chip.is-on[data-fixar="t10"]')`, 4000)) && /hoje/.test(await texto('.tarefa[data-id="t10"]')));

    await aba.clicar('.aba[data-vista="hoje"]');
    await confere("tarefa fixada aparece na lista hoje", await esperar(`!!document.querySelector('.tarefa[data-id="t10"]')`, 5000));
    await naLista("t10");
    await noFoco('.chip[data-fixar="t10"]');
    await confere("soltar do hoje tira a tarefa da lista", (await esperar(`!document.querySelector('.tarefa[data-id="t10"]')`, 4000)) && /saiu do hoje/.test(await aviso()));
    await desfazer();

    await naLista("t6");
    const total = await conta();
    const posicao = await js(`[...document.querySelectorAll(".tarefa")].findIndex(l => l.dataset.id === "t6")`);
    await noFoco('[data-duplicar="t6"]');
    await confere("duplicar cria uma cópia logo abaixo", (await esperar(`document.querySelectorAll(".tarefa").length === ${total + 1} && document.querySelector('.tarefa[data-id="t6"]')?.nextElementSibling?.querySelector(".titulo-tarefa")?.textContent === "Lição 4 do curso de SwiftUI"`, 4000)) && /duplicada/.test(await aviso()));
    await desfazer();
    await confere("desfazer a duplicação remove a cópia", await esperar(`document.querySelectorAll(".tarefa").length === ${total}`, 4000));
    await noFoco('[data-excluir="t6"]');
    await confere("excluir tira a tarefa e avisa", (await esperar(`!document.querySelector('.tarefa[data-id="t6"]') && document.querySelectorAll(".tarefa").length === ${total - 1}`, 4000)) && /excluída/.test(await aviso()) && (await sel()) !== "t6");
    await desfazer();
    await confere("desfazer a exclusão devolve a tarefa ao mesmo lugar", await esperar(`document.querySelectorAll(".tarefa").length === ${total} && [...document.querySelectorAll(".tarefa")][${posicao}]?.dataset.id === "t6"`, 4000));
    await naLista("t6");
    await aba.tecla("Backspace", "Backspace", 8);
    await confere("backspace com a ficha ativa exclui", await esperar(`!document.querySelector('.tarefa[data-id="t6"]')`, 4000));
    await desfazer();

    await naLista("t4");
    await aba.tecla("e", "KeyE", 69, "");
    await confere("e abre a nota", (await ativo()) === "TEXTAREA" && (await titulo()) === "Treino de força");
    await escape();
    await aba.tecla("d", "KeyD", 68, "");
    await confere("d leva ao campo de data", (await ativo()) === "quandoEntrada");
    await escape();
    await aba.tecla("t", "KeyT", 84, "");
    await confere("t abre o título", (await ativo()) === "foco-titulo-input");
    await escape();
    await aba.tecla("p", "KeyP", 80, "");
    await confere("p fixa no hoje", await esperar(`!!document.querySelector('#focoCorpo .chip.is-on[data-fixar="t4"]')`, 4000));
    await aba.tecla("p", "KeyP", 80, "");
    await confere("p de novo solta", await esperar(`!document.querySelector('#focoCorpo .chip.is-on[data-fixar]')`, 4000));

    await aba.tecla("e", "KeyE", 69, "");
    const c1 = await aba.centro('.tarefa[data-id="t1"] .titulo-tarefa');
    await aba.mover(c1.x, c1.y);
    await dormir(300);
    await confere("editando, passar o mouse não troca o foco", (await titulo()) === "Treino de força" && (await ativo()) === "TEXTAREA");
    await soltar();

    await aba.clicar("#entrada");
    await aba.tecla("e", "KeyE", 69, "e");
    await confere("letra no campo de captura é texto, não atalho", await js(`!document.querySelector("#focoCorpo .nota-caixa textarea") && document.querySelector("#entrada").value === "e"`));
    await escape();

    await naLista("t7");
    // O olho entra com o texto se embaralhando (380 ms): esperar assentar.
    await confere("tarefa concluída mostra reabrir na ficha", (await esperar(`!!document.querySelector('#focoCorpo .foco-acoes [data-reabrir="t7"]') && !document.querySelector('#focoCorpo .foco-acoes [data-concluir]') && /concluída/.test(document.querySelector("#focoCorpo .foco-olho")?.textContent ?? "")`, 4000)));
  } finally {
    ok("nenhum erro no console durante tudo isso", aba.erros.length === 0, [...new Set(aba.erros)].slice(0, 4).join(" | "));
    aba.fechar();
  }
}

// Rodada 7: o módulo de hábitos dentro do Console. As tarefas continuam cobertas pela bateria da ficha.
async function bateriaHabitos(pasta = "r7") {
  console.log("\n— Módulos · hábitos —");
  const aba = await abrir("file://" + path.join(aqui, pasta, "index.html"), { data: "2026-12-18T10:00:00" });
  const { js, dormir } = aba;
  const esperar = async (condicao, ms = 3000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) { if (await js(condicao)) return true; await dormir(100); }
    return false;
  };
  const texto = seletor => js(`document.querySelector(${JSON.stringify(seletor)})?.textContent ?? null`);
  const conta = seletor => js(`document.querySelectorAll(${JSON.stringify(seletor)}).length`);
  const confere = async (nome, passou, detalhe) => ok(nome, passou, passou ? "" : (detalhe ?? String(await estado())));
  const estado = () => js(`JSON.stringify({ linhas: [...document.querySelectorAll(".tarefa")].map(l => l.dataset.id + (l.classList.contains("is-feita") ? "+" : "") + (l.classList.contains("fora-do-dia") ? "f" : "")).join(" "), sel: estado.sel, dia: estado.dia, modulo: estado.modulo, titulo: document.querySelector("#tituloTexto").textContent, ficha: document.querySelectorAll("#focoCorpo .ficha-foco").length, aviso: document.querySelector("#aviso").hidden ? null : document.querySelector("#aviso").textContent, ativo: document.activeElement?.id || document.activeElement?.className || document.activeElement?.tagName })`);
  const desfazer = async () => { await dormir(650); await aba.clicar("#aviso button"); await esperar('document.querySelector("#aviso").hidden', 2000); };
  const noFoco = async seletor => { await esperar(`!document.querySelector("#focoCorpo").inert && document.getAnimations().every(a => a.playState !== "running" || a.effect.getTiming().iterations === Infinity) && !!document.querySelector(${JSON.stringify("#focoCorpo " + seletor)})`, 6000); await aba.clicar(`#focoCorpo ${seletor}`); };
  const naLista = async id => { await esperar(`document.getAnimations().every(a => a.playState !== "running" || a.effect.getTiming().iterations === Infinity) && !!document.querySelector('.tarefa[data-id="${id}"] .titulo-tarefa')`, 6000); await aba.clicar(`.tarefa[data-id="${id}"] .titulo-tarefa`); await esperar(`!document.querySelector("#focoCorpo").inert && !!document.querySelector('#focoCorpo [data-concluir="${id}"], #focoCorpo [data-reabrir="${id}"]')`, 5000); };
  try {
    const pronta = await esperar('window.Anota && Anota.pendentes === 0 && document.documentElement.dataset.pronto === "1" && document.querySelector("#boot").hidden', 10000);
    if (pasta === "r9") await confere("abertura concluída no início", pronta && (await js('estado.modulo === "inicio" && !document.querySelector("#semana").hidden && document.querySelector("#trilho").hidden && document.querySelector("#abas").hidden')));
    else await confere("abertura concluída no módulo de tarefas", pronta && (await js('estado.modulo === "tarefas" && document.querySelector("#semana").hidden && !document.querySelector("#trilho").hidden')));

    await aba.clicar('#modulos [data-modulo="habitos"]');
    await confere("hábitos troca o módulo, esconde as áreas e mostra a semana", await esperar('document.querySelectorAll("#grupos .tarefa.habito").length > 0 && !document.querySelector("#semana").hidden', 4000) && (await js('document.querySelector("#trilho").hidden && getComputedStyle(document.querySelector("#abas")).display === "none" && document.querySelector(".app").classList.contains("m-habitos") && document.querySelector("#modulos .aba.is-ativa").dataset.modulo === "habitos"')));
    await confere("o título vira hábitos e a semana tem sete dias", (await esperar('document.querySelector("#tituloTexto").textContent === "hábitos"', 4000)) && (await conta(".semana-celula")) === 7 && /03 no dia/.test(await texto("#sobrelinha")) && (await js(`document.querySelectorAll(".semana-celula:not(.futuro)").length === (new Date().getDay() + 6) % 7 + 1`)));
    await confere("a lista traz os três do dia, os dois fora e o arquivado", await js(`[...document.querySelectorAll(".tarefa")].map(l => l.dataset.id).join(" ") === "h1 h3 h5 h2 h4 h6" && [...document.querySelectorAll('[data-grupo="hoje"] .tarefa')].length === 3`), await js(`[...document.querySelectorAll(".tarefa")].map(l => l.dataset.id).join(" ")`));
    await confere("fora do dia não tem caixa clicável e o arquivado vem por último", await js(`document.querySelector('.tarefa[data-id="h2"]').classList.contains("fora-do-dia") && document.querySelector('.tarefa[data-id="h6"]').classList.contains("fora-do-dia") && !!document.querySelector('[data-grupo="arquivados"] .tarefa[data-id="h6"]')`));
    const rotulos = await js(`JSON.stringify({ h1: document.querySelector('.tarefa[data-id="h1"] .ficha.serie')?.textContent, h3: document.querySelector('.tarefa[data-id="h3"] .ficha:not(.serie)')?.textContent, h4: document.querySelector('.tarefa[data-id="h4"] .ficha:not(.serie)')?.textContent, h2: document.querySelector('.tarefa[data-id="h2"] .ficha:not(.serie)')?.textContent })`);
    await confere("a linha mostra a série e a frequência", rotulos === JSON.stringify({ h1: "↑ 06", h3: "seg qua sex", h4: "a cada 2 dias", h2: "qua sáb" }), rotulos);
    await confere("os pontos da semana têm sete por linha", (await js(`document.querySelectorAll('.tarefa[data-id="h1"] .semana-mini i').length`)) === 7);

    await confere("a ficha abre no primeiro hábito aberto", await esperar('document.querySelectorAll("#focoCorpo .ficha-foco").length === 1 && document.querySelector("#focoCorpo .foco-titulo")?.textContent === "lavar louça"', 4000) && (await js('estado.sel === "h1"')));
    await confere("a ficha mostra a frequência com o dia aceso", await js(`document.querySelectorAll("#focoCorpo .chips.dias .chip").length === 7 && !!document.querySelector('#focoCorpo [data-harea][data-destino="pessoal"].is-on')`));
    await noFoco('[data-hfreq="h1"][data-tipo="semanal"][data-dia="3"]');
    await esperar(`!!document.querySelector('[data-grupo="fora"] .tarefa[data-id="h1"]')`, 4000);
    await desfazer();
    await confere("desfazer a frequência devolve o hábito ao dia e à frente do letreiro", (await esperar(`!!document.querySelector('[data-grupo="hoje"] .tarefa[data-id="h1"]') && !document.querySelector('.tarefa[data-id="h1"]').classList.contains("fora-do-dia") && document.querySelector('.tarefa[data-id="h1"] .ficha:not(.serie)').textContent === "diária"`, 4000)) && (await texto("#fita")).includes("próximas▸lavar louça") && (await js('estado.sel === "h1"')), await texto("#fita"));
    await noFoco('[data-hfreq="h1"][data-tipo="semanal"][data-dia="3"]');
    await confere("escolher uma quarta vira semanal", (await esperar(`!!document.querySelector('#focoCorpo .chips.dias .chip.is-on[data-dia="3"]') && !document.querySelector('#focoCorpo .chip.is-on[data-hfreq][data-tipo="diaria"]')`, 4000)) && /repete qua/.test(await texto("#aviso")) && (await texto('.tarefa[data-id="h1"] .ficha:not(.serie)')) === "qua" && (await js('estado.sel !== "h1"')));
    await naLista("h1");
    await noFoco('[data-hfreq="h1"][data-tipo="semanal"][data-dia="1"]');
    await confere("acrescentar segunda", await esperar(`document.querySelectorAll('#focoCorpo .chips.dias .chip.is-on').length === 2 && document.querySelector('.tarefa[data-id="h1"] .ficha:not(.serie)').textContent === "seg qua"`, 4000));
    await noFoco('[data-hfreq="h1"][data-tipo="semanal"][data-dia="1"]');
    await confere("tirar segunda deixa só quarta", await esperar(`document.querySelectorAll('#focoCorpo .chips.dias .chip.is-on').length === 1 && document.querySelector('.tarefa[data-id="h1"] .ficha:not(.serie)').textContent === "qua"`, 4000));
    await noFoco('[data-hfreq="h1"][data-tipo="semanal"][data-dia="3"]');
    await confere("tirar todos os dias volta a diária", await esperar(`document.querySelector('#focoCorpo .chip.is-on[data-hfreq][data-tipo="diaria"]') !== null && document.querySelector('.tarefa[data-id="h1"] .ficha:not(.serie)').textContent === "diária"`, 4000) && (await js('estado.sel === "h1"')));

    await naLista("h1");
    await js(`(() => { const c = document.querySelector('#focoCorpo [data-hintervalo="h1"]'); c.focus(); c.value = "4"; c.dispatchEvent(new Event("change", { bubbles: true })); return true; })()`);
    await confere("a cada 4 dias acende o intervalo e tira o hábito do dia", (await esperar(`document.querySelector('.tarefa[data-id="h1"] .ficha:not(.serie)').textContent === "a cada 4 dias" && document.querySelector('.tarefa[data-id="h1"]').classList.contains("fora-do-dia")`, 4000)) && /a cada 4 dias/.test(await texto("#aviso")) && (await js('estado.sel !== "h1"')));
    await naLista("h1");
    await confere("fora do dia, o hábito reabre na ficha com o intervalo aceso", await js(`estado.sel === "h1" && document.querySelector('#focoCorpo .chip.intervalo.is-on input')?.value === "4"`));
    await noFoco('[data-hfreq="h1"][data-tipo="diaria"]');
    await confere("diária volta a acender e devolve o hábito ao dia", (await esperar(`document.querySelector('.tarefa[data-id="h1"] .ficha:not(.serie)').textContent === "diária" && !document.querySelector('#focoCorpo .chip.intervalo.is-on') && !document.querySelector('.tarefa[data-id="h1"]').classList.contains("fora-do-dia")`, 4000)) && (await js('estado.sel === "h1"')));

    await naLista("h1");
    await noFoco('[data-harea="h1"][data-destino="aprendizado"]');
    await confere("mudar a área", (await esperar(`!!document.querySelector('#focoCorpo .chip.is-on[data-harea="h1"][data-destino="aprendizado"]') && document.querySelector('.tarefa[data-id="h1"] .fichas').textContent.trim() !== "diária"`, 4000)) && /movido para Aprendizado/.test(await texto("#aviso")));
    await desfazer();

    await naLista("h1");
    await noFoco('[data-concluir="h1"]');
    await confere("marcar anima e avisa a série", (await esperar(`document.querySelector('.tarefa[data-id="h1"]').classList.contains("is-feita") && estado.sel !== "h1"`, 4000)) && /feito · série de 7/.test(await texto("#aviso")));
    await desfazer();
    await confere("desfazer a marcação", await esperar(`!document.querySelector('.tarefa[data-id="h1"]').classList.contains("is-feita")`, 4000));
    await aba.clicar(`.tarefa[data-id="h3"] .caixa`);
    await esperar(`document.querySelector('.tarefa[data-id="h3"]').classList.contains("is-feita") && !document.querySelector('.tarefa[data-id="h3"]').dataset.ocupado && !document.querySelector("#aviso").hidden`, 4000);
    await confere("clicar na caixa marca e a semana conta", /01\/03/.test(await js(`document.querySelector(".semana-celula.is-hoje").textContent`)), await texto(".semana-celula.is-hoje"));
    await aba.clicar(`.tarefa[data-id="h3"] .titulo-tarefa`);
    await esperar(`!document.querySelector("#focoCorpo").inert && !!document.querySelector('#focoCorpo [data-reabrir="h3"]')`, 5000);
    await aba.tecla("Backspace", "Backspace", 8);
    await confere("backspace com a ficha aberta exclui", await esperar(`!document.querySelector('.tarefa[data-id="h3"]')`, 4000) && /excluído/.test(await texto("#aviso")));
    await desfazer();
    await confere("desfazer a exclusão devolve o hábito", await esperar(`!!document.querySelector('.tarefa[data-id="h3"]')`, 4000));

    await aba.clicar(`.tarefa[data-id="h3"] .titulo-tarefa`);
    await aba.tecla("t", "KeyT", 84, "");
    await confere("t abre o título do hábito", (await js("document.activeElement.getAttribute('aria-label')")) === "Título do hábito");
    await aba.tecla("Escape", "Escape", 27);
    await aba.tecla("e", "KeyE", 69, "");
    await confere("e abre a nota do hábito", (await js("document.activeElement.getAttribute('aria-label')")) === "Nota do hábito");
    await aba.tecla("Escape", "Escape", 27);
    await aba.tecla("d", "KeyD", 68, "");
    await confere("d leva aos chips de frequência", await js(`document.activeElement.dataset.hfreq === "h3"`));
    await aba.tecla("Escape", "Escape", 27);

    await aba.clicar(".semana-celula:nth-child(1)");
    await confere("clicar num dia da semana troca o dia", (await esperar('estado.dia < 0 && document.querySelector(".semana-celula.is-sel") === document.querySelectorAll(".semana-celula")[0]', 4000)) && (await esperar('/\\d{2}\\.\\d{2}/.test(document.querySelector("#tituloTexto").textContent) && !document.querySelector("#tituloTexto").textContent.startsWith("hábitos")', 4000)) && (await js('document.querySelector("#semana .semana-celula.is-hoje").classList.contains("is-hoje") && document.querySelector("#tituloTexto").dataset.txt !== "hábitos"')));
    await aba.clicar(".semana-celula.is-hoje");
    await confere("voltar para hoje", await esperar('estado.dia === 0 && document.querySelector("#tituloTexto").textContent === "hábitos"', 4000));
    await aba.clicar(".semana-celula:nth-child(1)");
    await esperar('estado.dia === -4 && document.getAnimations().every(a => a.playState !== "running" || a.effect.getTiming().iterations === Infinity)', 6000);
    await aba.clicar(`.tarefa[data-id="h1"] .caixa`);
    await esperar(`document.querySelector('.tarefa[data-id="h1"]').classList.contains("is-feita") && !document.querySelector('.tarefa[data-id="h1"]').dataset.ocupado`, 4000);
    await aba.clicar('#modulos [data-modulo="tarefas"]');
    await aba.clicar('#modulos [data-modulo="habitos"]');
    await confere("voltar ao módulo devolve hoje, sem a marcação do outro dia", (await esperar(`estado.modulo === "habitos" && estado.dia === 0 && !!document.querySelector('[data-grupo="hoje"] .tarefa[data-id="h1"]')`, 4000)) && (await js(`estado.sel === "h1" && !document.querySelector('.tarefa[data-id="h1"]').classList.contains("is-feita") && !document.querySelector("#tituloTexto").textContent.startsWith("segunda")`)));

    const andamentoAntes = await texto("#andamento");
    await aba.clicar("#entrada");
    await aba.digitar('anota "passear com o dogs"');
    await aba.tecla("Enter", "Enter", 13, "\r");
    await confere("capturar cria um hábito diário e abre a ficha dele", (await esperar(`!!document.querySelector('.tarefa[data-id="h101"]') && document.querySelector('#focoCorpo .foco-titulo')?.textContent === "passear com o dogs"`, 4000)) && /hábito criado/.test(await texto("#aviso")) && (await conta(".tarefa")) === 7);
    await desfazer();
    await confere("desfazer a captura remove o hábito, o letreiro e a contagem", (await esperar(`!document.querySelector('.tarefa[data-id="h101"]')`, 4000)) && (await texto("#andamento")) === andamentoAntes && !(await texto("#fita")).includes("passear com o dogs"), await texto("#andamento") + " · " + await texto("#fita"));

    await aba.clicar(`.tarefa[data-id="h5"] .caixa`);
    await esperar(`document.querySelector('.tarefa[data-id="h5"]').classList.contains("is-feita") && !document.querySelector('.tarefa[data-id="h5"]').dataset.ocupado && !document.querySelector("#aviso").hidden`, 4000);
    await confere("marcar um hábito por intervalo não o tira do dia", await js(`document.querySelector('.tarefa[data-id="h5"]').classList.contains("is-feita") && !!document.querySelector('[data-grupo="hoje"] .tarefa[data-id="h5"]') && !document.querySelector('.tarefa[data-id="h5"]').classList.contains("fora-do-dia")`));
    await desfazer();

    await naLista("h5");
    await noFoco('[data-harquivar="h5"]');
    await confere("arquivar tira o hábito do dia", (await esperar(`!document.querySelector('[data-grupo="hoje"] .tarefa[data-id="h5"]') && document.querySelector('.tarefa[data-id="h5"]').classList.contains("fora-do-dia") && !!document.querySelector('[data-grupo="arquivados"] .tarefa[data-id="h5"]')`, 4000)) && /arquivado/.test(await texto("#aviso")));

    await aba.clicar('#modulos [data-modulo="tarefas"]');
    await confere("voltar a tarefas restaura as áreas e o trilho", await esperar('estado.modulo === "tarefas" && !document.querySelector("#trilho").hidden && document.querySelector("#semana").hidden && getComputedStyle(document.querySelector("#abas")).display !== "none" && !!document.querySelector("#focoCorpo .ficha-foco")', 4000));
  } finally {
    ok("nenhum erro no console durante tudo isso", aba.erros.length === 0, [...new Set(aba.erros)].slice(0, 4).join(" | "));
    aba.fechar();
  }
}

// Rodada 8: água. Os totais vêm da amostra com o relógio em sexta 18/12/2026 às 10:00.
async function bateriaAgua(pasta = "r8") {
  console.log("\n— Módulos · água —");
  const aba = await abrir("file://" + path.join(aqui, pasta, "index.html"), { data: "2026-12-18T10:00:00" });
  const { js, dormir } = aba;
  const esperar = async (condicao, ms = 3000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) { if (await js(condicao)) return true; await dormir(100); }
    return false;
  };
  const texto = seletor => js(`document.querySelector(${JSON.stringify(seletor)})?.textContent ?? null`);
  const conta = seletor => js(`document.querySelectorAll(${JSON.stringify(seletor)}).length`);
  const calmo = () => esperar('window.Anota && Anota.pendentes === 0 && document.getAnimations().every(a => a.playState !== "running" || a.effect.getTiming().iterations === Infinity)', 6000);
  const confere = async (nome, passou, detalhe) => ok(nome, passou, passou ? "" : (detalhe ?? String(await estado())));
  const estado = () => js(`JSON.stringify({ linhas: [...document.querySelectorAll(".tarefa")].map(l => l.dataset.id).join(" "), sel: estado.sel, dia: estado.dia, modulo: estado.modulo, titulo: document.querySelector("#tituloTexto").textContent, sobre: document.querySelector("#sobrelinha").textContent, copos: document.querySelectorAll(".copo.cheio").length, texto: document.querySelector(".copo-texto")?.textContent, ficha: document.querySelectorAll("#focoCorpo .ficha-foco").length, aviso: document.querySelector("#aviso").hidden ? null : document.querySelector("#aviso").textContent, andamento: document.querySelector("#andamento").textContent })`);
  const desfazer = async () => { await dormir(650); await aba.clicar("#aviso button"); await esperar('document.querySelector("#aviso").hidden', 2000); };
  const ficha = () => esperar('!document.querySelector("#focoCorpo").inert && document.querySelectorAll("#focoCorpo .ficha-foco").length === 1 && !document.querySelector(".foco-titulo-input") && !document.querySelector("#focoCorpo textarea")', 5000);
  const naLista = async seletor => { await calmo(); await aba.clicar(seletor); await ficha(); };
  const noFoco = async seletor => { await calmo(); await aba.clicar(`#focoCorpo ${seletor}`); };
  const escrever = valor => js(`(() => { const c = document.activeElement; c.value = ${JSON.stringify(valor)}; return true; })()`);
  const ativo = () => js("document.activeElement.getAttribute('aria-label')");
  try {
    const pronta = await esperar('window.Anota && Anota.pendentes === 0 && document.documentElement.dataset.pronto === "1" && document.querySelector("#boot").hidden', 10000);
    if (pasta === "r9") await confere("abertura concluída no início", pronta && (await js('estado.modulo === "inicio" && !document.querySelector("#semana").hidden && document.querySelector("#trilho").hidden && document.querySelector("#abas").hidden')));
    else await confere("abertura concluída no módulo de tarefas", pronta && (await js('estado.modulo === "tarefas" && document.querySelector("#faixaAgua").hidden && document.querySelector("#atalhosAgua").hidden')));

    await aba.clicar('#modulos [data-modulo="agua"]');
    await confere("água troca o módulo, esconde as vistas e mostra a semana", await esperar('!document.querySelector("#semana").hidden && !document.querySelector("#faixaAgua").hidden && !document.querySelector("#atalhosAgua").hidden', 4000) && (await js('estado.modulo === "agua" && document.querySelector("#trilho").hidden && getComputedStyle(document.querySelector("#abas")).display === "none" && document.querySelector("#modulos .aba.is-ativa").dataset.modulo === "agua" && document.querySelectorAll("#atalhosAgua [data-ml]").length === 3')));
    await confere("o título é água e a sobrelinha traz total, meta e percentual", (await esperar('document.querySelector("#tituloTexto").textContent === "água"', 4000)) && await esperar(`document.querySelector("#sobrelinha").textContent === "bom dia · sex · 18.12 · 1,25 L de 2,00 L · 63%"`, 4000), await texto("#sobrelinha"));
    await confere("cinco copos acesos para 1,25 L e o texto de quanto falta", await esperar(`document.querySelectorAll(".copo").length === 8`, 4000) && await esperar(`document.querySelectorAll(".copo.cheio").length === 5`, 4000) && /1,25 L · faltam 750 ml/.test(await texto(".copo-texto")) && /meta 2,00 L/.test(await texto(".copo-texto")), await texto(".copo-texto"));
    await confere("a semana mostra o total de cada dia contra a meta", (await js(`document.querySelector(".semana-celula.is-hoje .q").textContent + " " + document.querySelector(".semana-celula:not(.futuro):nth-child(5) .q").textContent + " " + document.querySelectorAll(".semana-celula.futuro").length`)) === "1,25/2,00 1,25/2,00 2" && (await js(`document.querySelectorAll(".semana-celula:not(.futuro)")[3].querySelector(".q").textContent`)) === "1,50/2,00");
    await confere("a lista tem três registros de hoje, sem caixa clicável", await esperar(`document.querySelectorAll(".tarefa.registro").length === 3`, 4000) && (await js(`[...document.querySelectorAll(".tarefa.registro .titulo-tarefa")].map(t => t.textContent).join(" ") === "500 ml 500 ml 250 ml" && [...document.querySelectorAll(".tarefa.registro .caixa")].every(c => getComputedStyle(c).visibility === "hidden" && !c.dataset.alternar) && document.querySelector(".tarefa.registro .dim").textContent === "12:15" && document.querySelector("[data-grupo] .grupo-topo").textContent.includes("de hoje")`)));

    await aba.clicar('#atalhosAgua [data-ml="500"]');
    await confere("+ 500 ml cria a linha e atualiza copos, semana, cabeça e rodapé", (await esperar('document.querySelectorAll(".tarefa.registro").length === 4 && !!document.querySelector(".tarefa.registro.nova")', 4000)) && await esperar(`document.querySelectorAll(".copo.cheio").length === 7`, 4000) && /1,75 L · faltam 250 ml/.test(await texto(".copo-texto")) && (await js(`document.querySelector(".semana-celula.is-hoje .q").textContent`)) === "1,75/2,00" && await esperar(`/1,75 L de 2,00 L · 88%/.test(document.querySelector("#sobrelinha").textContent)`, 4000) && await esperar(`(document.querySelector("#andamento")?.textContent ?? null) === "88%"`, 4000) && await esperar(`document.querySelectorAll("#segmentos i.on").length === 11`, 4000) && /\+ 500 ml/.test(await texto("#aviso")) && await esperar(`(document.querySelector(".tarefa.registro .titulo-tarefa")?.textContent ?? null) === "500 ml"`, 4000) && (await texto("#fita")).includes("10:00 500 ml"));
    await desfazer();
    await confere("desfazer o atalho restaura tudo", (await esperar('document.querySelectorAll(".tarefa.registro").length === 3', 4000)) && await esperar(`document.querySelectorAll(".copo.cheio").length === 5`, 4000) && await esperar(`(document.querySelector("#andamento")?.textContent ?? null) === "63%"`, 4000) && (await js(`document.querySelector(".semana-celula.is-hoje .q").textContent`)) === "1,25/2,00");

    await aba.clicar("[data-meta-agua]");
    await confere("clicar na meta abre o campo em litros", (await ativo()) === "Meta em litros" && (await js("document.activeElement.value")) === "2,00");
    await escrever("2,50");
    await aba.tecla("Enter", "Enter", 13, "\r");
    await confere("a meta nova muda o texto, o percentual e o número de copos", (await esperar('document.querySelector(".copo-texto").textContent.includes("meta 2,50 L") && !document.querySelector("#metaEntrada")', 4000)) && await esperar(`document.querySelectorAll(".copo").length === 10`, 4000) && await esperar(`document.querySelectorAll(".copo.cheio").length === 5`, 4000) && await esperar(`document.querySelector("#sobrelinha").textContent === "bom dia · sex · 18.12 · 1,25 L de 2,50 L · 50%"`, 4000) && await esperar(`(document.querySelector("#andamento")?.textContent ?? null) === "50%"`, 4000) && /faltam 1\.250 ml/.test(await texto(".copo-texto")) && (await js(`document.querySelector(".semana-celula.is-hoje .q").textContent`)) === "1,25/2,50" && /meta: 2,50 L/.test(await texto("#aviso")));
    await desfazer();
    await confere("desfazer a meta devolve 2,00 L", (await esperar('document.querySelector(".copo-texto").textContent.includes("meta 2,00 L")', 4000)) && await esperar(`document.querySelectorAll(".copo").length === 8`, 4000) && await esperar(`(document.querySelector("#andamento")?.textContent ?? null) === "63%"`, 4000));

    await aba.clicar("#entrada");
    await aba.digitar('anota "300 ml depois do treino"');
    await aba.tecla("Enter", "Enter", 13, "\r");
    await confere("capturar cria o registro com a quantidade e a nota", (await esperar(`document.querySelectorAll(".tarefa.registro").length === 4 && !!document.querySelector(".tarefa.registro:first-child [title='Tem nota']")`, 4000)) && await esperar(`(document.querySelector(".tarefa.registro .titulo-tarefa")?.textContent ?? null) === "300 ml"`, 4000) && /registrado · 300 ml/.test(await texto("#aviso")) && await esperar(`/1,55 L de 2,00 L · 78%/.test(document.querySelector("#sobrelinha").textContent)`, 4000) && (await js(`document.querySelector('#focoCorpo .foco-titulo')?.textContent === "300 ml" && document.querySelector("#focoCorpo .nota-caixa")?.textContent === "depois do treino"`)));
    await desfazer();
    await confere("desfazer a captura remove o registro da lista", await esperar('document.querySelectorAll(".tarefa.registro").length === 3 && document.querySelector("#aviso").hidden', 4000) && await esperar(`(document.querySelector("#andamento")?.textContent ?? null) === "63%"`, 4000));

    await aba.clicar(".semana-celula:nth-child(4)");
    await confere("clicar noutro dia troca o dia visto", (await esperar('estado.dia === -1 && document.querySelector("#tituloTexto").textContent === "quinta 17.12"', 4000)) && await esperar(`document.querySelector("#sobrelinha").textContent === "bom dia · sex · 18.12 · 1,50 L de 2,00 L · 75%"`, 4000) && await esperar(`document.querySelectorAll(".copo.cheio").length === 6`, 4000) && await esperar(`document.querySelectorAll(".tarefa.registro").length === 3`, 4000) && (await js(`document.querySelector(".grupo-topo").textContent.includes("quinta") && document.querySelector(".tarefa.registro .titulo-tarefa").textContent === "250 ml"`)));
    await aba.clicar(".semana-celula.is-hoje");
    await confere("voltar para hoje", (await esperar('estado.dia === 0 && document.querySelector("#tituloTexto").textContent === "água"', 4000)) && await esperar(`(document.querySelector("#andamento")?.textContent ?? null) === "63%"`, 4000));

    await naLista('.tarefa.registro[data-id="a2"] .titulo-tarefa');
    await aba.tecla("t", "KeyT", 84, "");
    await confere("t abre a edição da quantidade", (await ativo()) === "Quantidade");
    await escrever("750 ml");
    await aba.tecla("Enter", "Enter", 13, "\r");
    await confere("editar a quantidade muda a linha, o total e avisa com desfazer", (await esperar('document.querySelector(\'.tarefa[data-id="a2"] .titulo-tarefa\').textContent === "750 ml"', 4000)) && await esperar(`/1,50 L de 2,00 L · 75%/.test(document.querySelector("#sobrelinha").textContent)`, 4000) && await esperar(`(document.querySelector("#andamento")?.textContent ?? null) === "75%"`, 4000) && /750 ml/.test(await texto("#aviso")));
    await desfazer();
    await confere("desfazer a edição devolve 500 ml", (await esperar('document.querySelector(\'.tarefa[data-id="a2"] .titulo-tarefa\').textContent === "500 ml"', 4000)) && await esperar(`(document.querySelector("#andamento")?.textContent ?? null) === "63%"`, 4000));
    await naLista('.tarefa[data-id="a2"] .titulo-tarefa');
    await aba.tecla("e", "KeyE", 69, "");
    await confere("e abre a nota do registro", (await ativo()) === "Nota do registro");
    await aba.tecla("Escape", "Escape", 27);
    await naLista('.tarefa[data-id="a2"] .titulo-tarefa');
    await aba.tecla("d", "KeyD", 68, "");
    await confere("d leva à hora", await js("document.activeElement.id") === "horaEntrada");
    await escrever("09:45");
    await aba.tecla("Enter", "Enter", 13, "\r");
    await confere("enter aplica a hora", (await esperar('document.querySelector(\'.tarefa[data-id="a2"] .dim\').textContent === "09:45"', 4000)) && (await js('!!document.querySelector(\'#focoCorpo [data-atalho="a2"]\')')));

    await naLista('.tarefa[data-id="a2"] .titulo-tarefa');
    await noFoco('[data-excluir-r="a2"]');
    await confere("excluir tira o registro e recalcula", (await esperar('!document.querySelector(\'.tarefa[data-id="a2"]\') && document.querySelectorAll(".tarefa.registro").length === 2', 4000)) && /registro excluído/.test(await texto("#aviso")) && await esperar(`(document.querySelector("#andamento")?.textContent ?? null) === "38%"`, 4000) && await esperar(`document.querySelectorAll(".copo.cheio").length === 3`, 4000));
    await desfazer();
    await confere("desfazer a exclusão devolve o registro", await esperar('!!document.querySelector(\'.tarefa[data-id="a2"]\') && document.querySelectorAll(".tarefa.registro").length === 3', 4000) && await esperar(`(document.querySelector("#andamento")?.textContent ?? null) === "63%"`, 4000));

    await aba.clicar('#modulos [data-modulo="tarefas"]');
    await confere("voltar a tarefas restaura as vistas, o trilho e esconde a água", await esperar('estado.modulo === "tarefas" && !document.querySelector("#trilho").hidden && document.querySelector("#semana").hidden && document.querySelector("#faixaAgua").hidden && document.querySelector("#atalhosAgua").hidden && getComputedStyle(document.querySelector("#abas")).display !== "none" && !!document.querySelector("#focoCorpo .ficha-foco")', 4000));
  } finally {
    ok("nenhum erro no console durante tudo isso", aba.erros.length === 0, [...new Set(aba.erros)].slice(0, 4).join(" | "));
    aba.fechar();
  }
}

// Rodada 8: dinheiro. Saldos calculados à mão sobre a amostra, com o relógio em sexta 18/12/2026.
async function bateriaDinheiro(pasta = "r8") {
  console.log("\n— Módulos · dinheiro —");
  const aba = await abrir("file://" + path.join(aqui, pasta, "index.html"), { data: "2026-12-18T10:00:00" });
  const { js, dormir } = aba;
  const esperar = async (condicao, ms = 3000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) { if (await js(condicao)) return true; await dormir(100); }
    return false;
  };
  const texto = seletor => js(`document.querySelector(${JSON.stringify(seletor)})?.textContent ?? null`);
  const conta = seletor => js(`document.querySelectorAll(${JSON.stringify(seletor)}).length`);
  const confere = async (nome, passou, detalhe) => ok(nome, passou, passou ? "" : (detalhe ?? String(await estado())));
  const estado = () => js(`JSON.stringify({ linhas: [...document.querySelectorAll(".tarefa")].map(l => l.dataset.id).join(" "), sel: estado.sel, sub: estado.sub, mes: estado.mes, conta: estado.conta, resumo: document.querySelector("#resumo").textContent, mesRotulo: document.querySelector("#mesRotulo").textContent, ficha: document.querySelectorAll("#focoCorpo .ficha-foco").length, aviso: document.querySelector("#aviso").hidden ? null : document.querySelector("#aviso").textContent })`);
  const resumo = () => js(`JSON.stringify([...document.querySelectorAll("#resumo .v")].map(v => v.textContent))`);
  const desfazer = async () => { await dormir(650); await aba.clicar("#aviso button"); await esperar('document.querySelector("#aviso").hidden', 2000); };
  const calmo = () => esperar('window.Anota && Anota.pendentes === 0 && document.getAnimations().every(a => a.playState !== "running" || a.effect.getTiming().iterations === Infinity)', 6000);
  const ficha = () => esperar('!document.querySelector("#focoCorpo").inert && document.querySelectorAll("#focoCorpo .ficha-foco").length === 1 && !document.querySelector(".foco-titulo-input") && !document.querySelector("#focoCorpo textarea")', 5000);
  const naLista = async seletor => { await calmo(); await aba.clicar(seletor); await ficha(); };
  const noFoco = async seletor => { await calmo(); await aba.clicar(`#focoCorpo ${seletor}`); };
  const noCampo = async id => { await calmo(); await aba.clicar(`#focoCorpo #${id}`); };
  const escrever = valor => js(`(() => { const c = document.activeElement; c.value = ${JSON.stringify(valor)}; return true; })()`);
  const enter = () => aba.tecla("Enter", "Enter", 13, "\r");
  try {
    const pronta = await esperar('window.Anota && Anota.pendentes === 0 && document.documentElement.dataset.pronto === "1" && document.querySelector("#boot").hidden', 10000);
    if (pasta === "r9") await confere("abertura concluída no início", pronta && (await js('estado.modulo === "inicio" && !document.querySelector("#semana").hidden && document.querySelector("#trilho").hidden && document.querySelector("#abas").hidden')));
    else await confere("abertura concluída no módulo de tarefas", pronta);

    await aba.clicar('#modulos [data-modulo="dinheiro"]');
    await confere("dinheiro troca o módulo e mostra as sub-abas no lugar das vistas", await esperar('!document.querySelector("#resumo").hidden && !document.querySelector("#subAbas").hidden', 4000) && (await js('estado.modulo === "dinheiro" && estado.sub === "mes" && document.querySelector("#trilho").hidden && document.querySelector("#semana").hidden && getComputedStyle(document.querySelector("#abas")).display === "none" && [...document.querySelectorAll("#subAbas .aba-t")].map(b => b.textContent).join(" ") === "mês metas recorrentes" && !document.querySelector("#barraDinheiro").hidden')));
    await confere("a faixa de resumo fecha com a amostra da conta normal", (await resumo()) === JSON.stringify(["R$ 2.817,90", "R$ 7.500,00", "R$ 4.682,10", "84%"]) && (await js(`document.querySelector("#resumo .resumo-celula:nth-child(3)").classList.contains("perigo") && !document.querySelector("#resumo .resumo-celula:nth-child(4)").classList.contains("perigo")`)), await resumo());
    await confere("título, sobrelinha, seletor de mês e contas", (await esperar('document.querySelector("#tituloTexto").textContent === "dinheiro"', 4000)) && await esperar(`document.querySelector("#sobrelinha").textContent === "bom dia · sex · 18.12 · dezembro · conta normal"`, 4000) && await esperar(`(document.querySelector("#mesRotulo")?.textContent ?? null) === "dezembro 2026"`, 4000) && (await js(`[...document.querySelectorAll("[data-conta-banco]")].map(b => b.textContent + (b.classList.contains("is-on") ? "*" : "")).join(" ")`)) === "conta normal* vale alimentação" && (await js('document.querySelector(\'[data-mes="1"]\').disabled')));
    await confere("a lista do mês agrupa por dia, do mais novo para o mais antigo", await esperar(`document.querySelectorAll(".tarefa.lancamento").length === 17`, 4000) && (await js(`[...document.querySelectorAll(".grupo-topo")].slice(0, 4).map(g => g.textContent.replace(/##|\\d+$/g, "").trim()).join(" | ")`)) === "18 · sex | 16 · qua | 14 · seg | 12 · sáb" && await esperar(`(document.querySelector(".grupo-topo .n")?.textContent ?? null) === "01"`, 4000) && (await js(`(() => { const l = document.querySelector(".tarefa.lancamento"); return l.querySelector(".sinal-valor").textContent === "−" && l.querySelector(".valor").textContent === "−R$ 95,35" && l.querySelector(".titulo-tarefa").textContent === "feira da manhã" && l.querySelector(".ficha.cat").textContent.includes("mercado"); })()`)) && await esperar(`(document.querySelector("#andamento")?.textContent ?? null) === "84%"`, 4000));
    await aba.clicar("#entrada");
    await aba.digitar('anota "farmácia extra 120,50"');
    await enter();
    await confere("capturar uma despesa cria a linha e mexe na faixa", (await esperar('document.querySelectorAll(".tarefa.lancamento").length === 18 && document.querySelector("#entrada").value === ""', 4000)) && (await js(`(() => { const l = document.querySelector(".tarefa.lancamento"); return l.querySelector(".sinal-valor").textContent === "−" && l.querySelector(".valor").textContent === "−R$ 120,50" && l.querySelector(".titulo-tarefa").textContent === "farmácia extra" && !l.querySelector(".ficha.cat"); })()`)) && (await resumo()) === JSON.stringify(["R$ 2.697,40", "R$ 7.500,00", "R$ 4.802,60", "84%"]) && /lançado · −R\$ 120,50/.test(await texto("#aviso")));
    await desfazer();
    await confere("desfazer a despesa restaura a faixa", (await esperar('document.querySelectorAll(".tarefa.lancamento").length === 17', 4000)) && (await resumo()) === JSON.stringify(["R$ 2.817,90", "R$ 7.500,00", "R$ 4.682,10", "84%"]));
    await aba.clicar("#entrada");
    await aba.digitar('anota "freela +300"');
    await enter();
    await confere("capturar uma receita soma nas entradas", (await esperar('document.querySelectorAll(".tarefa.lancamento").length === 18', 4000)) && (await js(`(() => { const l = document.querySelector(".tarefa.lancamento"); return l.querySelector(".sinal-valor").textContent === "+" && l.querySelector(".valor.receita").textContent === "+R$ 300,00"; })()`)) && (await resumo()) === JSON.stringify(["R$ 3.117,90", "R$ 7.800,00", "R$ 4.682,10", "84%"]) && /lançado · \+R\$ 300,00/.test(await texto("#aviso")));
    await desfazer();
    await confere("desfazer a receita", (await esperar('document.querySelectorAll(".tarefa.lancamento").length === 17 && document.querySelector("#aviso").hidden', 4000)) && (await resumo()) === JSON.stringify(["R$ 2.817,90", "R$ 7.500,00", "R$ 4.682,10", "84%"]));

    await aba.clicar('[data-mes="-1"]');
    await confere("o mês anterior muda o seletor, a lista e a faixa", (await esperar('estado.mes === -1 && document.querySelectorAll(".tarefa.lancamento").length === 6', 4000)) && await esperar(`(document.querySelector("#mesRotulo")?.textContent ?? null) === "novembro 2026"`, 4000) && (await resumo()) === JSON.stringify(["R$ 4.865,00", "R$ 7.500,00", "R$ 2.635,00", "51%"]) && await esperar(`(document.querySelector("#andamento")?.textContent ?? null) === "51%"`, 4000) && await esperar(`/novembro/.test(document.querySelector("#sobrelinha").textContent)`, 4000) && (await js('!document.querySelector(\'[data-mes="1"]\').disabled')));
    await aba.clicar('[data-conta-banco="vale"]');
    await confere("trocar de conta muda os totais", (await esperar('estado.conta === "vale" && document.querySelectorAll(".tarefa.lancamento").length === 0', 4000)) && (await resumo()) === JSON.stringify(["R$ 0,00", "R$ 0,00", "R$ 0,00", "0%"]) && await esperar(`/vale alimentação/.test(document.querySelector("#sobrelinha").textContent)`, 4000) && (await texto("#grupos")).includes("nenhum lançamento"));
    await aba.clicar('[data-mes="1"]');
    await confere("a conta vale em dezembro", (await esperar('estado.mes === 0 && document.querySelectorAll(".tarefa.lancamento").length === 4', 4000)) && (await resumo()) === JSON.stringify(["R$ 454,50", "R$ 600,00", "R$ 145,50", "3%"]) && (await js(`[...document.querySelectorAll(".tarefa.lancamento")].every(l => l.textContent.includes("vale"))`)));
    await esperar('/vale alimentação/.test(document.querySelector("#sobrelinha").textContent)', 4000);
    await aba.clicar('[data-conta-banco="normal"]');

    await aba.clicar('#subAbas [data-sub="metas"]');
    await confere("a vista de metas lista as quatro com barras coerentes", (await esperar('estado.sub === "metas" && document.querySelectorAll(".tarefa.meta-linha").length === 6', 4000)) && await esperar(`document.querySelectorAll(".meta-barra").length === 4`, 4000) && (await js(`(() => { const l = document.querySelector('.tarefa[data-id="m:mercado"]'); return l.querySelector(".meta-barra b").style.width === "90%" && /R\\$ 1\\.256,60 de R\\$ 1\\.400,00 · restam R\\$ 143,40/.test(l.querySelector(".meta-texto").textContent) && !document.querySelectorAll(".tarefa.estourou").length && document.querySelector('.tarefa[data-id="m:moradia"] .meta-barra b').style.width === "90%"; })()`)) && await esperar(`document.querySelector("#focoCorpo .foco-titulo")?.textContent === "moradia"`, 4000));
    await aba.clicar('#subAbas [data-sub="mes"]');
    await aba.clicar("#entrada");
    await aba.digitar('anota "mercado 200"');
    await enter();
    await confere("despesa sem categoria não mexe nas metas", (await esperar('document.querySelectorAll(".tarefa.lancamento").length === 18', 4000)) && (await resumo()) === JSON.stringify(["R$ 2.617,90", "R$ 7.500,00", "R$ 4.882,10", "84%"]));
    await noFoco('.chip[data-cat]:not(.is-on)[data-valor="mercado"]');
    await confere("mudar a categoria na ficha recalcula metas e resumo", (await esperar('document.querySelector(".tarefa.lancamento .ficha.cat")?.textContent.includes("mercado") && document.querySelector(".tarefa.lancamento .valor").textContent === "−R$ 200,00"', 4000)) && (await resumo()) === JSON.stringify(["R$ 2.617,90", "R$ 7.500,00", "R$ 4.882,10", "88%"]) && /categoria · mercado/.test(await texto("#aviso")));
    await aba.clicar('#subAbas [data-sub="metas"]');
    await confere("a meta que passou do limite fica em vermelho e diz quanto", (await esperar('document.querySelectorAll(".tarefa.meta-linha").length === 6', 4000)) && (await js(`(() => { const l = document.querySelector('.tarefa[data-id="m:mercado"]'); return l.classList.contains("estourou") && l.querySelector(".meta-barra b").style.width === "100%" && /R\\$ 1\\.456,60 de R\\$ 1\\.400,00 · passou R\\$ 56,60/.test(l.querySelector(".meta-texto").textContent); })()`)));
    await naLista('.tarefa[data-id="m:transporte"] .titulo-tarefa');
    await noCampo("limiteEntrada");
    await escrever("400,00");
    await enter();
    await confere("editar o limite da meta", (await esperar('document.querySelector(\'.tarefa[data-id="m:transporte"] .meta-texto\').textContent.includes("de R$ 400,00") && document.querySelector(\'.tarefa[data-id="m:transporte"] .meta-barra b\').style.width === "68%"', 4000)) && /meta · transporte R\$ 400,00/.test(await texto("#aviso")));
    await desfazer();
    await naLista('.tarefa[data-id="m:saude"] .titulo-tarefa');
    await noFoco('[data-meta-limite="m:saude"]');
    await confere("criar meta para uma categoria sem meta", (await esperar('!!document.querySelector(\'.tarefa[data-id="m:saude"] .meta-barra\') && document.querySelectorAll(".meta-barra").length === 5', 4000)) && /meta criada · saúde/.test(await texto("#aviso")));
    await desfazer();
    await confere("desfazer a criação devolve a categoria sem meta", (await esperar('document.querySelectorAll(".meta-barra").length === 4 && document.querySelector(\'.tarefa[data-id="m:saude"]\').classList.contains("sem-meta")', 4000)) && (await resumo()) === JSON.stringify(["R$ 2.617,90", "R$ 7.500,00", "R$ 4.882,10", "88%"]));

    await aba.clicar('#subAbas [data-sub="recorrentes"]');
    await confere("a vista de recorrentes lista as três", (await esperar('estado.sub === "recorrentes" && document.querySelectorAll(".tarefa.recorrente").length === 3', 4000)) && (await js(`[...document.querySelectorAll(".tarefa.recorrente")].map(l => l.querySelector(".titulo-tarefa").textContent + " " + [...l.querySelectorAll(".ficha")].map(f => f.textContent).join(",")).join(" | ")`)) === "streaming de música R$ 29,90,mensal dia 10,ativa,lazer | academia R$ 120,00,mensal dia 05,ativa,saúde | recarga do vale R$ 600,00,mensal dia 02,ativa,vale" && await esperar(`document.querySelector("#focoCorpo .foco-titulo")?.textContent === "streaming de música"`, 4000));
    await noFoco('[data-ativa="r1"][data-valor="0"]');
    await confere("a ficha desativa a recorrente", (await esperar('document.querySelector(\'.tarefa[data-id="r1"] .ficha.inativa\').textContent === "desativada"', 4000)) && /recorrente desativada/.test(await texto("#aviso")) && (await js(`!!document.querySelector('#focoCorpo [data-ativa="r1"][data-valor="0"].is-on')`)));
    await noFoco('[data-freq="r1"][data-valor="anual"]');
    await confere("a ficha muda a frequência", (await esperar('/anual/.test(document.querySelector(\'.tarefa[data-id="r1"]\').textContent)', 4000)) && (await js(`!!document.querySelector('#focoCorpo [data-freq="r1"][data-valor="anual"].is-on')`)));
    await noCampo("valorEntrada");
    await escrever("39,90");
    await enter();
    await confere("a ficha muda o valor da recorrente", (await esperar('document.querySelector(\'.tarefa[data-id="r1"] .ficha\').textContent === "R$ 39,90"', 4000)) && /valor · −R\$ 39,90/.test(await texto("#aviso")));

    await aba.clicar('#subAbas [data-sub="mes"]');
    await aba.clicar("#entrada");
    await aba.digitar('anota "800,00"');
    await enter();
    await confere("captura sem descrição vira sem descrição", (await esperar('document.querySelector(".tarefa.lancamento .titulo-tarefa")?.textContent === "sem descrição"', 4000)) && await esperar(`(document.querySelector(".tarefa.lancamento .valor")?.textContent ?? null) === "−R$ 800,00"`, 4000));
    await noCampo("valorEntrada");
    await aba.clicar("#valorEntrada");
    await aba.digitar("+");
    await aba.tecla("Home", "Home", 36);
    await aba.digitar("+");
    await enter();
    await confere("mais na frente do valor torna receita", (await esperar('document.querySelector(".tarefa.lancamento .valor.receita")?.textContent === "+R$ 800,00"', 4000)) && (await js(`document.querySelector(".tarefa.lancamento .sinal-valor").textContent === "+"`)));
    await noCampo("valorEntrada");
    await escrever("1.250,00");
    await enter();
    await confere("editar o valor na ficha", (await esperar('document.querySelector(".tarefa.lancamento .valor")?.textContent === "+R$ 1.250,00"', 4000)) && /valor · \+R\$ 1\.250,00/.test(await texto("#aviso")) && (await resumo()) === JSON.stringify(["R$ 3.867,90", "R$ 8.750,00", "R$ 4.882,10", "88%"]));
    await noFoco('.chip[data-tipo]:not(.is-on)[data-valor="despesa"]');
    await confere("chip de tipo troca a receita em despesa", (await esperar('document.querySelector(".tarefa.lancamento .valor:not(.receita)")?.textContent === "−R$ 1.250,00"', 4000)) && (await js(`document.querySelector(".tarefa.lancamento .sinal-valor").textContent === "−"`)) && (await resumo()) === JSON.stringify(["R$ 1.367,90", "R$ 7.500,00", "R$ 6.132,10", "88%"]));
    await noCampo("dataEntrada");
    await escrever("2026-12-17");
    await enter();
    await confere("mudar a data reagrupa o lançamento", (await esperar('document.querySelector(".tarefa.lancamento[data-id]:nth-child(1)") !== null && [...document.querySelectorAll(".tarefa.lancamento")].some(l => l.textContent.includes("1.250,00") && l.closest(".grupo").querySelector(".grupo-topo").textContent.includes("17 · qui"))', 4000)) && /movido para 2026-12-17/.test(await texto("#aviso")));
    await noFoco('.chip[data-banco]:not(.is-on)[data-valor="vale"]');
    await confere("mudar a conta tira o lançamento da lista e avisa", (await esperar('document.querySelectorAll(".tarefa.lancamento").length === 18', 4000)) && /conta · vale alimentação/.test(await texto("#aviso")));
    await desfazer();
    await confere("desfazer a conta devolve o lançamento", (await esperar('document.querySelectorAll(".tarefa.lancamento").length === 19', 4000)));
    await naLista(".tarefa.lancamento .titulo-tarefa");
    await aba.tecla("Backspace", "Backspace", 8);
    await confere("backspace com a ficha aberta exclui o lançamento", (await esperar('document.querySelectorAll(".tarefa.lancamento").length === 18', 4000)) && /lançamento excluído/.test(await texto("#aviso")));
    await desfazer();
    await confere("desfazer a exclusão", (await esperar('document.querySelectorAll(".tarefa.lancamento").length === 19', 4000)));
    await aba.clicar('#modulos [data-modulo="tarefas"]');
    await confere("voltar a tarefas restaura as vistas", await esperar('estado.modulo === "tarefas" && !document.querySelector("#trilho").hidden && document.querySelector("#resumo").hidden && document.querySelector("#subAbas").hidden && getComputedStyle(document.querySelector("#abas")).display !== "none" && !!document.querySelector("#focoCorpo .ficha-foco")', 4000));
  } finally {
    ok("nenhum erro no console durante tudo isso", aba.erros.length === 0, [...new Set(aba.erros)].slice(0, 4).join(" | "));
    aba.fechar();
  }
}

// Rodada 9: o Início. Contas calculadas à mão sobre a amostra, com o relógio em sexta 18/12/2026 às 10:00.
async function bateriaInicio() {
  console.log("\n— Início —");
  const aba = await abrir("file://" + path.join(aqui, "r9", "index.html"), { data: "2026-12-18T10:00:00" });
  const { js, dormir } = aba;
  const esperar = async (condicao, ms = 3000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) { if (await js(condicao)) return true; await dormir(100); }
    return false;
  };
  const texto = seletor => js(`document.querySelector(${JSON.stringify(seletor)})?.textContent ?? null`);
  const conta = seletor => js(`document.querySelectorAll(${JSON.stringify(seletor)}).length`);
  const ns = () => js(`JSON.stringify([...document.querySelectorAll(".painel-topo .n")].map(n => n.textContent))`);
  const calmo = () => esperar('document.getAnimations().every(a => a.playState !== "running" || a.effect.getTiming().iterations === Infinity)', 6000);
  const confere = async (nome, passou, detalhe) => ok(nome, passou, passou ? "" : (detalhe ?? String(await estado())));
  const estado = () => js(`JSON.stringify({ modulo: estado.modulo, sel: estado.sel, titulo: document.querySelector("#tituloTexto").textContent, sobre: document.querySelector("#sobrelinha").textContent, andamento: document.querySelector("#andamento").textContent, ns: [...document.querySelectorAll(".painel-topo .n")].map(n => n.textContent), foco: document.querySelector("#focoCorpo .foco-titulo")?.textContent, aviso: document.querySelector("#aviso").hidden ? null : document.querySelector("#aviso").textContent })`);
  const desfazer = async () => { await dormir(650); await aba.clicar("#aviso button"); await esperar('document.querySelector("#aviso").hidden', 2000); };
  const irInicio = async () => { await aba.clicar('#modulos [data-modulo="inicio"]'); await esperar('estado.modulo === "inicio"', 4000); };
  const capturar = async comando => { await aba.clicar("#entrada"); await aba.digitar(comando); await aba.tecla("Enter", "Enter", 13, "\r"); };
  try {
    await confere("abertura concluída no início", await esperar('window.Anota && Anota.pendentes === 0 && document.documentElement.dataset.pronto === "1" && document.querySelector("#boot").hidden', 10000) && (await esperar('estado.modulo === "inicio" && !document.querySelector("#semana").hidden && document.querySelector("#trilho").hidden && document.querySelector("#abas").hidden && document.querySelector("#subabas").hidden && document.querySelector("#grupos").hidden && !document.querySelector("#inicio").hidden', 4000)));
    await confere("a barra tem cinco módulos com o início aceso", (await conta("#modulos .aba")) === 5 && (await js('document.querySelector("#modulos .aba.is-ativa")?.dataset.modulo === "inicio"')));
    await confere("a grade do início tem sete dias e quatro painéis", (await conta(".semana-celula")) === 7 && (await conta(".painel-mod")) === 4);
    await confere("o título é início e a sobrelinha fecha com as contas do dia", (await esperar('document.querySelector("#tituloTexto").textContent === "início"', 4000)) && (await esperar(`document.querySelector("#sobrelinha").textContent === "bom dia · sexta-feira · 18.12 · 06 tarefas · 03 hábitos"`, 4000)), await texto("#sobrelinha"));
    await confere("o painel direito abre com o resumo do dia e nada selecionado", await js(`document.querySelector("#focoCorpo .foco-olho")?.textContent === "resumo do dia" && document.querySelector("#focoCorpo .foco-titulo")?.textContent === "9 para hoje" && document.querySelector("#focoCorpo .foco-nota")?.textContent === "06 tarefas abertas · 03 hábitos abertos" && estado.sel === null`));
    await confere("o rodapé mostra 2/11 com dois segmentos acesos e a semana conta 00/03", (await texto("#andamento")) === "2/11" && (await conta("#segmentos i")) === 11 && (await conta("#segmentos i.on")) === 2 && (await texto(".semana-celula.is-hoje .q")) === "00/03");
    await confere("os quatro painéis mostram as contas da amostra", (await ns()) === JSON.stringify(["abertas 06", "00/03", "1,25 de 2,00", "metas 84%"]), await ns());
    await confere("o painel de dinheiro traz saldo, entradas, saídas e os três últimos lançamentos", (await js(`JSON.stringify([...document.querySelectorAll(".painel-valores dd")].map(d => d.textContent))`)) === JSON.stringify(["R$ 2.817,90", "R$ 7.500,00", "R$ 4.682,10"]) && (await js(`JSON.stringify([...document.querySelectorAll('.painel-mod[data-abrir="dinheiro"] .painel-item')].map(i => i.querySelector(".titulo-tarefa").textContent + " " + i.querySelector(".valor").textContent))`)) === JSON.stringify(["feira da manhã −R$ 95,35", "condomínio −R$ 450,00", "consulta −R$ 300,00"]));
    await confere("o painel de hoje lista as três primeiras tarefas abertas", (await js(`JSON.stringify([...document.querySelectorAll('.painel-mod[data-abrir="tarefas"] .painel-item')].map(i => i.dataset.id))`)) === JSON.stringify(["t1", "t2", "t3"]) && (await texto('.painel-item[data-id="t3"] .dim')) === "14:00");
    await confere("o painel de água enche cinco copos de oito", (await conta('.painel-mod[data-abrir="agua"] .copo')) === 8 && (await conta('.painel-mod[data-abrir="agua"] .copo.cheio')) === 5);

    await aba.clicar('#inicio .painel-mod[data-abrir="habitos"] [data-alternar="h1"]');
    await confere("marcar um hábito no painel muda a conta, o rodapé e avisa com desfazer", (await esperar(`[...document.querySelectorAll(".painel-topo .n")][1]?.textContent === "01/03" && (document.querySelector("#andamento")?.textContent ?? null) === "3/11"`, 4000)) && (await texto(".semana-celula.is-hoje .q")) === "01/03" && /feito · série de 7/.test(await texto("#aviso")), await texto("#aviso"));
    await desfazer();
    await confere("desfazer a marcação restaura o painel e o rodapé", (await esperar(`[...document.querySelectorAll(".painel-topo .n")][1]?.textContent === "00/03" && (document.querySelector("#andamento")?.textContent ?? null) === "2/11"`, 4000)) && (await texto(".semana-celula.is-hoje .q")) === "00/03");

    await aba.clicar('#inicio .painel-mod[data-abrir="agua"] [data-ml="500"]');
    await confere("+ 500 ml no painel enche o medidor e muda a conta", (await esperar(`document.querySelectorAll('.painel-mod[data-abrir="agua"] .copo.cheio').length === 7`, 4000)) && (await esperar(`[...document.querySelectorAll(".painel-topo .n")][2]?.textContent === "1,75 de 2,00"`, 4000)) && /\+ 500 ml/.test(await texto("#aviso")), await texto("#aviso"));
    await aba.clicar('#modulos [data-modulo="agua"]');
    await confere("o lançamento aparece na semana do módulo de água", await esperar(`estado.modulo === "agua" && document.querySelector(".semana-celula.is-hoje .q")?.textContent === "1,75/2,00" && document.querySelector("#andamento").textContent === "88%"`, 4000));
    await irInicio();
    await desfazer();
    await confere("desfazer o lançamento restaura o medidor", (await esperar(`document.querySelectorAll('.painel-mod[data-abrir="agua"] .copo.cheio').length === 5`, 4000)) && (await esperar(`[...document.querySelectorAll(".painel-topo .n")][2]?.textContent === "1,25 de 2,00"`, 4000)));

    await calmo();
    await aba.clicar('#inicio .painel-mod[data-abrir="tarefas"] .painel-topo');
    await confere("clicar no fundo do painel de tarefas abre o módulo com as vistas", await esperar(`estado.modulo === "tarefas" && !document.querySelector("#subabas").hidden && !document.querySelector("#abas").hidden`, 4000));
    await irInicio();
    await calmo();
    await aba.clicar('#inicio .painel-mod[data-abrir="habitos"] .painel-topo');
    await confere("clicar no fundo do painel de hábitos abre hábitos", await esperar(`estado.modulo === "habitos" && document.querySelector("#subabas").hidden`, 4000));
    await irInicio();
    await calmo();
    await aba.clicar('#inicio .painel-mod[data-abrir="agua"] .painel-topo');
    await confere("clicar no fundo do painel de água abre água", await esperar(`estado.modulo === "agua" && document.querySelector("#subabas").hidden`, 4000));
    await irInicio();
    await calmo();
    await aba.clicar('#inicio .painel-mod[data-abrir="dinheiro"] .painel-topo');
    await confere("clicar no fundo do painel de dinheiro abre dinheiro com as sub-abas", await esperar(`estado.modulo === "dinheiro" && !document.querySelector("#subabas").hidden && !document.querySelector("#subAbas").hidden`, 4000));
    await irInicio();

    await calmo();
    await aba.clicar('#inicio .painel-mod[data-abrir="tarefas"] .painel-item[data-id="t3"]');
    await esperar(`estado.modulo === "tarefas" && estado.sel === "t3"`, 4000);
    // A lista renderiza sob o cursor parado e a prévia pega a linha de cima; tirar o mouse devolve o foco à seleção.
    await aba.mover(5, 5);
    await confere("clicar num item do painel hoje abre a ficha da tarefa em tarefas", await esperar(`document.querySelector("#focoCorpo .foco-titulo")?.textContent === "Fechar proposta da consultoria" && !!document.querySelector("#focoCorpo .ficha-foco") && estado.sel === "t3"`, 4000));
    await irInicio();

    await capturar('anota "tarefa pelo início"');
    await confere("capturar sem data no início manda para a inbox", (await esperar(`document.querySelector('[data-conta="inbox"]')?.textContent === "06"`, 4000)) && /capturada · inbox/.test(await texto("#aviso")), await texto("#aviso"));
    await desfazer();
    await confere("desfazer a captura devolve a contagem da inbox", await esperar(`document.querySelector('[data-conta="inbox"]')?.textContent === "05"`, 4000));
    await capturar('anota "tarefa pelo início hoje 15h"');
    await confere("capturar com hoje 15h coloca a tarefa no painel de hoje", (await esperar(`document.querySelector('.painel-item .titulo-tarefa')?.textContent === "tarefa pelo início" && document.querySelector('.painel-item .dim')?.textContent === "15:00"`, 4000)) && (await esperar(`[...document.querySelectorAll(".painel-topo .n")][0]?.textContent === "abertas 07" && (document.querySelector("#andamento")?.textContent ?? null) === "2/12"`, 4000)) && /capturada · hoje · 15:00/.test(await texto("#aviso")), await texto("#aviso"));
    await desfazer();
    await confere("desfazer a captura restaura o painel de hoje", (await esperar(`[...document.querySelectorAll(".painel-topo .n")][0]?.textContent === "abertas 06" && (document.querySelector("#andamento")?.textContent ?? null) === "2/11"`, 4000)) && (await js(`document.querySelector('.painel-item .titulo-tarefa')?.textContent !== "tarefa pelo início"`)));

    await js("document.activeElement.blur()");
    await aba.tecla("g", "KeyG", 71);
    await confere("g acende o indicador de módulo", await esperar(`!document.querySelector("#aguardando").hidden`, 2000));
    await aba.tecla("h", "KeyH", 72);
    await confere("g h abre os hábitos", await esperar(`estado.modulo === "habitos" && document.querySelector("#aguardando").hidden`, 2000));
    await aba.tecla("g", "KeyG", 71);
    await aba.tecla("i", "KeyI", 73);
    await confere("g i volta ao início", await esperar(`estado.modulo === "inicio" && document.querySelector("#aguardando").hidden`, 2000));
    await aba.tecla("g", "KeyG", 71);
    await aba.tecla("x", "KeyX", 88);
    await confere("g x não sai do início e apaga o indicador", await esperar(`estado.modulo === "inicio" && document.querySelector("#aguardando").hidden`, 2000));

    await aba.clicar('#modulos [data-modulo="tarefas"]');
    await confere("voltar a tarefas traz as vistas e o trilho", (await esperar(`estado.modulo === "tarefas" && !document.querySelector("#abas").hidden && !document.querySelector("#trilho").hidden`, 4000)) && (await esperar(`document.querySelector("#tituloTexto").textContent === "hoje"`, 4000)));
  } finally {
    ok("nenhum erro no console durante tudo isso", aba.erros.length === 0, [...new Set(aba.erros)].slice(0, 4).join(" | "));
    aba.fechar();
  }
}

const pedidos = process.argv.slice(2);
const nomes = Object.keys(MOCKUPS).filter(n => !pedidos.length || pedidos.some(p => n.toLowerCase().startsWith(p.toLowerCase())));
if (!nomes.length && !pedidos.some(p => "ios".startsWith(p.toLowerCase()))) { console.log("nenhum mockup com esse nome"); process.exit(2); }
for (const nome of nomes) await bateria(nome, MOCKUPS[nome]);
if (nomes.includes("Ficha")) await bateriaFicha();
if (nomes.includes("Modulos")) { await bateria("Modulos · tarefas", MOCKUPS.Modulos); await bateriaHabitos(); }
if (nomes.includes("Modulos8")) { await bateriaAgua(); await bateriaDinheiro(); }
if (nomes.includes("Modulos9")) { await bateriaInicio(); await bateriaHabitos("r9"); await bateriaAgua("r9"); await bateriaDinheiro("r9"); }
if (!pedidos.length || pedidos.some(p => "ios".startsWith(p.toLowerCase()))) await bateriaIos();

console.log(`\n${cheques - falhas}/${cheques} verificações passaram${falhas ? ` · ${falhas} falha(s)` : ""}`);
process.exit(falhas ? 1 : 0);
