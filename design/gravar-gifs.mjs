// gravar-gifs.mjs — grava os GIFs do README a partir dos mockups da r11 (web e iPhone).
// Uso: node design/gravar-gifs.mjs [nomes...]   (precisa do Google Chrome e do ffmpeg)
import { abrir } from "./navegador.mjs";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
const aqui = path.dirname(fileURLToPath(import.meta.url));
const SAIDA = path.join(aqui, "gifs"), TMP = path.join(tmpdir(), "anota-gifs");
const BASE = "file://" + path.join(aqui, "r11");
const SO = process.argv.slice(2);
const LARGURA = 1440, ALTURA = 900;
const DATA = "2026-12-21T09:40:00";
mkdirSync(SAIDA, { recursive: true });

async function esperar(js, dormir, seletor, limite = 200) {
  for (let i = 0; i < limite && !(await js(`!!document.querySelector(${JSON.stringify(seletor)})`)); i++) await dormir(100);
}

async function pronta(js, dormir) {
  for (let i = 0; i < 80 && !(await js("document.readyState === 'complete' && !!document.body")); i++) await dormir(100);
  await js("document.fonts && document.fonts.ready.then(() => true)");
  await js("(() => { const l = document.querySelector('.lab'); if (l) l.style.display = 'none'; return true; })()");
}

for (const grupo of [["web/index.html", "web"], ["ios/index.html", "ios"]]) {
  let aba = await abrir(null, { largura: LARGURA, altura: ALTURA, data: DATA });
  let js = aba.js, dormir = aba.dormir;
  const pasta = grupo[1];

  async function gravar(nome, hash, roteiro, semAbertura = true) {
    if (SO.length > 0 && !SO.includes(nome)) return;
    aba?.fechar();
    aba = await abrir(`${BASE}/${grupo[0]}${semAbertura ? "?sem-abertura" : ""}${hash}`, { largura: LARGURA, altura: ALTURA, data: DATA });
    js = aba.js; dormir = aba.dormir;
    await pronta(js, dormir);
    const ruido = nome.includes("abertura");
    const dir = `${TMP}/${nome}`; rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
    let rodando = true, n = 0; const t0 = Date.now();
    const laco = (async () => { while (rodando) { await aba.foto(String(n++).padStart(4, "0"), dir, { x: 0, y: 0, width: LARGURA, height: ALTURA }, 1, false, ruido ? "jpeg" : "png"); } })();
    await roteiro();
    rodando = false; await laco;
    const fps = Math.max(4, Math.round(n / ((Date.now() - t0) / 1000)));
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(fps), "-i", `${dir}/%04d.${ruido ? "jpg" : "png"}`, "-vf", `scale=${ruido || pasta === "ios" ? 600 : 720}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=${ruido ? 64 : 96}:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`, `${SAIDA}/${nome}.gif`]);
    console.log(nome, n, "quadros", fps, "fps", JSON.stringify(aba.erros));
  }
  const clicar = s => aba.clicar(s);
  const tecla = (t, codigo, vk, texto) => aba.tecla(t, codigo, vk, texto);
  const digitar = async (t, ms = 55) => { for (const c of t) { await aba.digitar(c); await dormir(ms); } };

  if (pasta === "web") {
    await gravar("web-abertura-inicio", "#inicio", async () => {
      await esperar(js, dormir, "[data-concluir]"); await dormir(3500);
      await clicar("[data-concluir]"); await dormir(3000);
    }, false);
    await gravar("web-tarefas", "#tarefas", async () => {
      await dormir(2600);
      await tecla("ArrowDown", "ArrowDown", 40); await dormir(500);
      await tecla("ArrowDown", "ArrowDown", 40); await dormir(700);
      await tecla("Enter", "Enter", 13, "\r"); await dormir(2600);
      await clicar("#lista .tarefa [data-check]"); await dormir(2200);
    });
    await gravar("web-corpo", "#corpo", async () => {
      await dormir(2600);
      await clicar(".agua-acoes [data-ml]"); await dormir(1100);
      await clicar(".agua-acoes [data-ml]"); await dormir(1300);
      await clicar(".corpo-habitos [data-hab]"); await dormir(2400);
    });
    await gravar("web-captura", "#inicio", async () => {
      await dormir(2600);
      await tecla("n", "KeyN", 78, "n"); await dormir(1000);
      await digitar("pagar o boleto amanhã 9h"); await dormir(1100);
      await tecla("Enter", "Enter", 13, "\r"); await dormir(2800);
    });
    await gravar("web-dinheiro", "#dinheiro", async () => {
      await dormir(2600);
      await tecla("l", "KeyL", 76, "l"); await dormir(1000);
      await digitar("4590", 90); await dormir(400);
      await clicar("#lancarDesc"); await digitar("farmacia"); await dormir(700);
      await clicar("#lancarOk"); await dormir(2600);
    });
  } else {
    await gravar("ios-hoje", "", async () => {
      await esperar(js, dormir, "#f1Lista li"); await dormir(2500);
      await clicar("#f1Lista li:nth-child(1)"); await dormir(1600);
      await clicar("#f1Mais"); await dormir(4800);
    }, false);
    await gravar("ios-agua-dinheiro", "", async () => {
      await esperar(js, dormir, "#f1Lista li"); await dormir(2500);
      await clicar("#f2Beber"); await dormir(1500);
      await clicar("#f2Beber"); await dormir(1800);
      await clicar("#f3Lancar"); await dormir(1600);
      await aba.arrastar("#f3Folha", 0, 170, 16); await dormir(2200);
    }, false);
  }
  aba.fechar();
}
