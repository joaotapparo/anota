// gravar-gifs.mjs — grava os GIFs do README a partir dos mockups no ar: r29 (web) e r30 (iPhone).
// Uso: node design/gravar-gifs.mjs [nomes...]   (precisa do Google Chrome e do ffmpeg)
import { abrir } from "./navegador.mjs";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
const aqui = path.dirname(fileURLToPath(import.meta.url));
const SAIDA = path.join(aqui, "gifs"), TMP = path.join(tmpdir(), "anota-gifs");
const SO = process.argv.slice(2);
const DATA = "2026-12-21T09:40:00";
const WEB = { base: "r29/web/index.html?sem-abertura", largura: 1440, altura: 900, final: 800 };
const FONE = { base: "r30/ios/app.html", largura: 402, altura: 874, final: 320 };
mkdirSync(SAIDA, { recursive: true });

async function gravar(nome, onde, hash, roteiro) {
  if (SO.length > 0 && !SO.includes(nome)) return;
  const { largura, altura, final } = onde;
  const aba = await abrir(`file://${aqui}/${onde.base}${hash}`, { largura, altura, data: DATA });
  await aba.js("(() => { for (const e of document.querySelectorAll('.lab, .dica-lab')) e.style.display = 'none'; return true; })()");
  await aba.dormir(2600);
  const dir = `${TMP}/${nome}`;
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  let rodando = true, n = 0;
  const inicio = Date.now();
  const laco = (async () => { while (rodando) await aba.foto(String(n++).padStart(4, "0"), dir, { x: 0, y: 0, width: largura, height: altura }, 1, false); })();
  try { await roteiro(aba); } finally { rodando = false; await laco; aba.fechar(); }
  const fps = n / ((Date.now() - inicio) / 1000);
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", fps.toFixed(2), "-i", `${dir}/%04d.png`, "-vf", `fps=${Math.min(12, Math.round(fps))},scale=${final}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=48:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle`, `${SAIDA}/${nome}.gif`]);
  console.log(nome, n, "quadros", fps.toFixed(1), "fps", JSON.stringify(aba.erros));
}
// Clica no primeiro elemento do seletor que está visível na tela.
const tocar = async (aba, seletor) => {
  await aba.js(`(() => { document.querySelectorAll("[data-gif]").forEach(e => e.removeAttribute("data-gif")); const e = [...document.querySelectorAll(${JSON.stringify(seletor)})].find(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth && e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); }); e?.setAttribute("data-gif", ""); return true; })()`);
  return aba.clicar("[data-gif]");
};
const digitar = async (aba, texto, ms = 60) => { for (const c of texto) { await aba.digitar(c); await aba.dormir(ms); } };

await gravar("web-inicio", WEB, "#inicio", async a => {
  await a.dormir(700);
  await tocar(a, ".pilula[data-concluir]"); await a.dormir(2600);
});
await gravar("web-tarefas", WEB, "#tarefas", async a => {
  await a.dormir(700);
  await tocar(a, ".check, [data-check]"); await a.dormir(2600);
});
await gravar("web-corpo", WEB, "#corpo", async a => {
  await a.dormir(600);
  await tocar(a, "[data-ml='250']"); await a.dormir(1500);
  await tocar(a, "[data-ml='500']"); await a.dormir(2200);
});
await gravar("web-dinheiro", WEB, "#dinheiro/gastos", async a => {
  await a.dormir(600);
  await tocar(a, "[data-corte]"); await a.dormir(1300);
  await tocar(a, "[data-corte]"); await a.dormir(2200);
});
await gravar("ios-corpo", FONE, "#corpo", async a => {
  await a.dormir(600);
  await tocar(a, "[data-bebe]"); await a.dormir(2400);
});
await gravar("ios-tarefas", FONE, "#tarefas", async a => {
  await a.dormir(600);
  await tocar(a, "[data-folha=agora]"); await a.dormir(2600);
});
await gravar("ios-anotar", FONE, "#inicio", async a => {
  await a.dormir(600);
  await a.clicar("[data-folha=captura]"); await a.dormir(1100);
  await digitar(a, "pagar o boleto amanhã 9h"); await a.dormir(1500);
});
