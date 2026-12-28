// fotografar.mjs — tira uma foto de cada rodada de design para o README.
// Uso: node design/fotografar.mjs [nomes...]   (precisa do Google Chrome e do ffmpeg)
import { abrir } from "./navegador.mjs";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
const aqui = path.dirname(fileURLToPath(import.meta.url));
const SAIDA = path.join(aqui, "fotos"), TMP = path.join(tmpdir(), "anota-fotos");
const DATA = "2026-12-21T09:40:00";
const SO = process.argv.slice(2);
const WEB = { largura: 1440, altura: 900, final: 960 };
const MESA = { largura: 1440, altura: 1120, final: 960 };
const FONE = { largura: 402, altura: 874, final: 402 };
const FOTOS = [
  ["r1", "r1/index.html", WEB],
  ["r2", "r2/index.html", WEB],
  ["r3", "r3/index.html", WEB],
  ["r4", "r4/index.html", WEB],
  ["r5", "r5/index.html", WEB],
  ["r7", "r7/index.html", WEB],
  ["r9", "r9/index.html", WEB],
  ["r10", "r10/index.html", WEB],
  ["r11", "r11/web/index.html?sem-abertura#inicio", WEB],
  ["r13", "r13/web/index.html?sem-abertura#dinheiro", WEB],
  ["r18", "r18/web/index.html?sem-abertura#corpo", WEB],
  ["r20", "r20/web/index.html?sem-abertura#dinheiro/gastos", WEB],
  ["r22", "r22/web/index.html?sem-abertura#corpo", WEB],
  ["r25", "r25/web/index.html?sem-abertura#inicio", WEB],
  ["r29-inicio", "r29/web/index.html?sem-abertura#inicio", WEB],
  ["r29-tarefas", "r29/web/index.html?sem-abertura#tarefas", WEB],
  ["r29-corpo", "r29/web/index.html?sem-abertura#corpo", WEB],
  ["r29-dinheiro", "r29/web/index.html?sem-abertura#dinheiro/gastos", WEB],
  ["r29-previsao", "r29/web/index.html?sem-abertura#dinheiro/previsao", WEB],
  ["ios", "ios/index.html", MESA],
  ["r11-ios", "r11/ios/index.html", MESA],
  ["r12-ios", "r12/ios/index.html", MESA],
  ["r15-ios", "r15/ios/index.html", MESA],
  ["r30-inicio", "r30/ios/app.html?sem-abertura#inicio", FONE],
  ["r30-tarefas", "r30/ios/app.html?sem-abertura#tarefas", FONE],
  ["r30-corpo", "r30/ios/app.html?sem-abertura#corpo", FONE],
  ["r30-dinheiro", "r30/ios/app.html?sem-abertura#dinheiro", FONE],
  ["r33-vagas", "r33/web/index.html?exemplo#carreira/vagas", WEB],
  ["r33-falta", "r33/web/index.html?exemplo#carreira/falta", WEB],
  ["r31-inicio", "r31/web/index.html?sem-abertura#inicio", WEB],
  ["r31-dinheiro", "r31/web/index.html?sem-abertura#dinheiro/gastos", WEB],
  ["r31-ios-inicio", "r31/ios/app.html?sem-abertura#inicio", FONE],
  ["r31-ios-corpo", "r31/ios/app.html?sem-abertura#corpo", FONE],
];
mkdirSync(SAIDA, { recursive: true });
for (const [nome, endereco, { largura, altura, final }] of FOTOS) {
  if (SO.length > 0 && !SO.includes(nome)) continue;
  const aba = await abrir(`file://${aqui}/${endereco}`, { largura, altura, data: DATA });
  await aba.dormir(3200);
  await aba.foto(nome, TMP, { x: 0, y: 0, width: largura, height: altura }, final === largura ? 2 : 1);
  aba.fechar();
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", path.join(TMP, `${nome}.png`), "-vf", `scale=${final === largura ? final * 1.5 : final}:-2:flags=lanczos`, "-q:v", "3", path.join(SAIDA, `${nome}.jpg`)]);
  console.log(nome, JSON.stringify(aba.erros));
}
