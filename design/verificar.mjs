// verificar.mjs — testes de regressão dos mockups de design.
// Uso: node design/verificar.mjs   (precisa do Google Chrome; caminho alternativo em CHROME=...)
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { abrir } from "./navegador.mjs";

const aqui = path.dirname(fileURLToPath(import.meta.url));
let falhas = 0;
const ok = (nome, passou, detalhe = "") => {
  console.log(`${passou ? "ok   " : "FALHA"}  ${nome}${!passou && detalhe ? "  → " + detalhe : ""}`);
  if (!passou) falhas++;
};

// Regressão 17/12/2026: dois identificadores iguais em app.js quebravam a página inteira.
try {
  execFileSync(process.execPath, ["--check", path.join(aqui, "r2", "app.js")], { stdio: "pipe" });
  ok("app.js sem erro de sintaxe", true);
} catch (e) {
  ok("app.js sem erro de sintaxe", false, String(e.stderr || e.message).split("\n").slice(0, 3).join(" "));
  process.exit(1);
}

const aba = await abrir("file://" + path.join(aqui, "r2", "index.html"));
const { js, dormir } = aba;
const texto = s => js(`document.querySelector(${JSON.stringify(s)})?.textContent ?? null`);
const conta = s => js(`document.querySelectorAll(${JSON.stringify(s)}).length`);
const esperar = async (condicao, ms = 3000) => {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { if (await js(condicao)) return true; await dormir(100); }
  return false;
};

try {
  ok("abertura concluída", await esperar(`document.documentElement.classList.contains("pronto") && document.querySelector("#boot").hidden`, 6000));
  ok("vista inicial é hoje", await texto("#tituloTexto") === "hoje", await texto("#tituloTexto"));
  ok("8 tarefas na vista hoje", await conta(".tarefa") === 8, String(await conta(".tarefa")));
  ok("relógio anda", await esperar(`document.querySelector("#relogio").textContent !== "00:00:00"`));
  ok("boot registrado no console", await esperar(`document.querySelectorAll(".linha-log").length >= 3`));

  const topoAntes = await js(`document.querySelector(".grupo-topo").getBoundingClientRect().top`);
  await aba.clicar(".tarefa[data-id=t1] .caixa");
  ok("concluir aplica o estado visual", await esperar(`document.querySelector(".tarefa[data-id=t1]")?.classList.contains("is-feita")`, 2000));
  ok("concluir move para o grupo de concluídas", await esperar(`!!document.querySelector(".grupo.feitas .tarefa[data-id=t1]")`, 2000));
  ok("concluir registra no console", await esperar(`document.querySelector(".linha-log.ok .texto-log")?.dataset.txt.includes("tarefa/concluir [t1]")`, 2000));
  ok("console mostra o nome inteiro da tarefa", await esperar(`(() => { const e = document.querySelector(".linha-log.ok .texto-log"); return !!e && e.scrollWidth <= e.clientWidth + 1 && e.textContent.includes("Responder review do PR do pipeline"); })()`, 4000));
  ok("andamento vai a 3/8", await texto("#andamento") === "3/8", await texto("#andamento"));
  ok("aviso com desfazer aparece", await js(`!document.querySelector("#aviso").hidden && !!document.querySelector("#aviso button")`));
  ok("aviso não empurra a lista", await js(`document.querySelector(".grupo-topo").getBoundingClientRect().top`) === topoAntes);
  await dormir(700);
  await aba.clicar("#aviso button");
  ok("desfazer restaura a tarefa", await esperar(`document.querySelector(".tarefa[data-id=t1]") && !document.querySelector(".tarefa[data-id=t1]").classList.contains("is-feita")`, 2000));
  ok("andamento volta a 2/8", await texto("#andamento") === "2/8", await texto("#andamento"));

  await aba.clicar(".aba[data-vista=inbox]");
  ok("vista inbox com 5 tarefas", await esperar(`document.querySelectorAll(".tarefa").length === 5 && document.querySelector("#tituloTexto").textContent === "inbox"`), String(await conta(".tarefa")));
  ok("aba mostra a contagem da inbox", await texto("[data-conta=inbox]") === "05", await texto("[data-conta=inbox]"));

  await aba.clicar("[data-mover=i1][data-destino=trabalho]");
  ok("triagem tira a tarefa da inbox", await esperar(`document.querySelectorAll(".tarefa").length === 4`, 3000), String(await conta(".tarefa")));
  ok("triagem conta na área de destino", await esperar(`document.querySelector("[data-conta='area:trabalho']")?.textContent === "04"`, 3000), await texto("[data-conta='area:trabalho']"));

  await aba.clicar("#entrada");
  await aba.digitar("anota \"ligar para a banca amanhã 9h\"");
  ok("parser reconhece amanhã 9h", await esperar(`!document.querySelector("#analise").hidden && document.querySelector("#analise").textContent === "amanhã · 09:00"`, 2000), await texto("#analise"));
  ok("parser destaca o trecho da data", await texto("#espelho mark") === "amanhã 9h", await texto("#espelho mark"));
  await aba.tecla("Enter", "Enter", 13, "\r");
  ok("captura com data futura vai para a inbox", await esperar(`document.querySelectorAll(".tarefa").length === 5 && document.querySelector("#entrada").value === ""`, 3000));
  ok("título capturado sai sem aspas nem o prefixo", await esperar(`document.querySelector(".tarefa .titulo-tarefa")?.textContent === "ligar para a banca"`, 2000), await texto(".tarefa .titulo-tarefa"));
  ok("retorno da captura aparece na linha de comando", await esperar(`document.querySelector("#analise").textContent.startsWith("✓") && document.querySelector("#aviso").hidden`, 2000), await texto("#analise"));
  ok("campo segue pronto para a próxima captura", await js(`document.activeElement.id === "entrada"`));
  ok("captura registra no console", await esperar(`!!document.querySelector(".linha-log.nova")`, 2000));

  await aba.digitar("anota \"pagar o boleto hoje 15h\"");
  ok("parser reconhece hoje 15h", await esperar(`document.querySelector("#analise").textContent === "hoje · 15:00"`, 2000), await texto("#analise"));
  await aba.tecla("Enter", "Enter", 13, "\r");
  await aba.clicar(".aba[data-vista=hoje]");
  ok("captura com data de hoje entra na lista Hoje", await esperar(`[...document.querySelectorAll(".tarefa")].some(l => l.textContent.includes("pagar o boleto") && l.textContent.includes("15:00"))`, 3000));

  await aba.clicar(".titulo");
  await aba.tecla("n", "KeyN", 78);
  ok("atalho N foca a captura", await js(`document.activeElement.id === "entrada"`));
  await aba.tecla("Escape", "Escape", 27);
  ok("Escape solta a captura", await js(`document.activeElement.id !== "entrada"`));

  const antes = await js(`document.querySelector(".tarefa.is-sel")?.dataset.id`);
  await aba.tecla("ArrowDown", "ArrowDown", 40);
  ok("setas navegam pela lista", await js(`document.querySelector(".tarefa.is-sel")?.dataset.id`) !== antes);

  await aba.tecla("2", "Digit2", 50);
  ok("tecla 2 troca o tema", await esperar(`document.documentElement.dataset.pele === "terminal"`, 1500));
} finally {
  ok("nenhum erro no console durante tudo isso", aba.erros.length === 0, aba.erros.join(" | "));
  aba.fechar();
}

console.log(falhas ? `\n${falhas} falha(s)` : "\ntudo passou");
process.exit(falhas ? 1 : 0);
