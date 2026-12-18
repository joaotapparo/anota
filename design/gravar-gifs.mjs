// gravar-gifs.mjs — grava os GIFs do README a partir do mockup do iOS.
// Uso: node design/gravar-gifs.mjs   (precisa do Google Chrome e do ffmpeg)
import { abrir } from "./navegador.mjs";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
const aqui = path.dirname(fileURLToPath(import.meta.url));
const SAIDA = path.join(aqui, "gifs"), TMP = path.join(tmpdir(), "anota-gifs");
const aba = await abrir("file://" + path.join(aqui, "ios", "index.html"), { largura: 1500, altura: 1000 });
const { js, dormir } = aba;
mkdirSync(SAIDA, { recursive: true });
for (let i = 0; i < 50 && !(await js(`document.documentElement.dataset.pronto === "1"`)); i++) await dormir(100);
await dormir(1500);
const T = (t, s = "") => `.tela[data-tela="${t}"] ${s}`.trim();
const ver = async s => { await js(`document.querySelector(${JSON.stringify(s)}).scrollIntoView({block:"center"})`); await dormir(300); };
const recorte = async ids => js(`(() => { const rs = ${JSON.stringify(ids)}.map(id => document.querySelector('.tela[data-tela="'+id+'"]').closest(".iphone").getBoundingClientRect()); const x = Math.min(...rs.map(r=>r.left)), y = Math.min(...rs.map(r=>r.top)), r = Math.max(...rs.map(r=>r.right)), b = Math.max(...rs.map(r=>r.bottom)); return {x:x+scrollX-8,y:y+scrollY-8,width:r-x+16,height:b-y+16}; })()`);

async function gravar(nome, ids, roteiro, largura = 360) {
  await js("location.reload()"); await dormir(500);
  for (let i = 0; i < 50 && !(await js(`document.documentElement.dataset.pronto === "1"`)); i++) await dormir(100);
  await dormir(1200);
  await js(`(() => { document.querySelector("#palco-gif")?.remove(); const d = document.createElement("div"); d.id = "palco-gif"; d.className = "trilha"; d.style.cssText = "padding:24px 28px;flex-wrap:nowrap"; for (const id of ${JSON.stringify(ids)}) d.append(document.querySelector('.tela[data-tela="'+id+'"]').closest(".peca")); document.querySelector(".prancha-topo").after(d); scrollTo(0,0); })()`);
  await dormir(400);
  const clip = await recorte(ids);
  const dir = `${TMP}/${nome}`; rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
  let rodando = true, n = 0; const t0 = Date.now();
  const laco = (async () => { while (rodando) { await aba.foto(String(n++).padStart(4, "0"), dir, clip, 1, false); } })();
  await roteiro();
  rodando = false; await laco;
  const fps = Math.max(4, Math.round(n / ((Date.now() - t0) / 1000)));
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(fps), "-i", `${dir}/%04d.png`, "-vf", `scale=${largura}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`, `${SAIDA}/${nome}.gif`]);
  console.log(nome, n, "quadros", fps, "fps");
}
const clicar = async s => { await aba.clicar(s); };
const arrastar = (s, dx) => aba.arrastar(s, dx, 0, 20);

await gravar("ios-hoje", ["hoje"], async () => {
  await dormir(800);
  await clicar(T("hoje", '[data-alternar="t1"]')); await dormir(1600);
  await arrastar(T("hoje", '.linha[data-id="t4"] .titulo-linha'), 160); await dormir(1600);
  await arrastar(T("hoje", '.linha[data-id="t5"] .titulo-linha'), -160); await dormir(1600);
  await clicar(T("hoje", ".comando-ios input"));
  for (const c of "pagar o boleto hoje 15h") { await aba.digitar(c); await dormir(60); }
  await dormir(900);
  await aba.tecla("Enter", "Enter", 13, "\r"); await dormir(1800);
  await js("document.activeElement.blur()");
});
await gravar("ios-captura", ["captura"], async () => { await dormir(9000); });
await gravar("ios-inbox", ["inbox"], async () => {
  await dormir(600);
  await arrastar(T("inbox", '.linha[data-id="i2"] .titulo-linha'), -220); await dormir(900);
  await clicar(T("inbox", '[data-mover="i2"][data-destino="aprendizado"]')); await dormir(1500);
  await arrastar(T("inbox", '.linha[data-id="i4"] .titulo-linha'), -220); await dormir(900);
  await clicar(T("inbox", '[data-mover="i4"][data-destino="pessoal"]')); await dormir(1800);
});
await gravar("ios-widgets", ["inicio", "inicio2"], async () => {
  await dormir(800);
  await clicar(T("inicio", '[data-w-alternar="t3"]')); await dormir(1500);
  await clicar(T("inicio2", '[data-w-alternar="t6"]')); await dormir(1500);
  await clicar(T("inicio", '[data-w-alternar="t2"]')); await dormir(1800);
}, 640);
await gravar("ios-siri", ["bloqueio", "siri"], async () => { await dormir(7500); }, 640);
await gravar("ios-offline", ["hoje", "ajustes"], async () => {
  await dormir(600);
  await clicar(T("ajustes", "[data-aviao]")); await dormir(1200);
  await clicar(T("hoje", '[data-alternar="t6"]')); await dormir(1200);
  await arrastar(T("hoje", '.linha[data-id="t3"] .titulo-linha'), 160); await dormir(1400);
  await clicar(T("ajustes", "[data-aviao]")); await dormir(2200);
}, 640);
console.log("erros", JSON.stringify(aba.erros));
aba.fechar();
