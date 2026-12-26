import { RODADAS } from "../pomodoroVista";
import { area, css, linha, REDUZ, tecido, tela, type Ponto } from "./base";

const TAU = Math.PI * 2;
const GOMOS = 24;
const POR_FOCO = GOMOS / RODADAS;
const LADOS = 3;
const FATIAS = 18;
const FOLHAS = 6;
const TOMBO = 0.55;

type Vetor = [number, number, number];

export interface Tinta {
  cheio: string;
  fundo: string;
}

function casca(a: number, f: number): Vetor {
  const r = Math.sin(f) * (1 - 0.045 * Math.abs(Math.sin(a * 2.5)) ** 6 * Math.sin(f));
  return [Math.sin(a) * r, -Math.cos(f) * 0.8 + 0.2 * Math.exp(-((f / 0.5) ** 2)), Math.cos(a) * r];
}

const deFrente = (q: readonly Ponto[]): boolean => q.reduce((t, p, i) => t + p[0] * q[(i + 1) % q.length]![1] - q[(i + 1) % q.length]![0] * p[1], 0) > 0;

export function desenharTomate(ctx: CanvasRenderingContext2D, cx: number, cy: number, R: number, giro: number, cheios: number, { cheio, fundo }: Tinta): void {
  const c = Math.cos(TOMBO);
  const s = Math.sin(TOMBO);
  const P = ([x, y, z]: Vetor): Ponto => [cx + x * R, cy + (y * c + z * s) * R];
  const miudo = R < 60;
  const traco = miudo ? 1.1 : 1.5;
  const pele = { cheia: new Path2D(), vazia: new Path2D() };
  const riscos = { cheia: new Path2D(), vazia: new Path2D() };
  for (let i = 0; i < GOMOS; i += 1) {
    const tipo = i + 0.5 < cheios ? "cheia" : "vazia";
    for (let m = 0; m < LADOS; m += 1) {
      const a0 = giro + ((i + m / LADOS) / GOMOS) * TAU;
      const a1 = a0 + TAU / GOMOS / LADOS;
      for (let k = 0; k < FATIAS; k += 1) {
        const f0 = (k / FATIAS) * Math.PI;
        const f1 = ((k + 1) / FATIAS) * Math.PI;
        const q: [Ponto, Ponto, Ponto, Ponto] = [P(casca(a0, f0)), P(casca(a1, f0)), P(casca(a1, f1)), P(casca(a0, f1))];
        if (!deFrente(q)) continue;
        pele[tipo].moveTo(...q[0]);
        for (const p of q.slice(1)) pele[tipo].lineTo(...p);
        pele[tipo].closePath();
        if (m > 0 || (miudo && i % 2 === 1)) continue;
        riscos[tipo].moveTo(...q[0]);
        riscos[tipo].lineTo(...q[3]);
      }
    }
  }
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = cheio;
  ctx.lineWidth = traco * 2;
  ctx.stroke(pele.cheia);
  ctx.stroke(pele.vazia);
  for (const [tipo, cor] of [["vazia", fundo], ["cheia", cheio]] as const) {
    ctx.fillStyle = cor;
    ctx.strokeStyle = cor;
    ctx.lineWidth = 0.7;
    ctx.fill(pele[tipo]);
    ctx.stroke(pele[tipo]);
  }
  ctx.lineWidth = miudo ? 0.8 : 1;
  for (const [tipo, cor, forca] of [["vazia", cheio, 0.75], ["cheia", fundo, 0.55]] as const) {
    ctx.strokeStyle = cor;
    ctx.globalAlpha = forca;
    ctx.stroke(riscos[tipo]);
  }
  ctx.globalAlpha = 1;

  const em = (a: number, r: number, h: number): Ponto => P([Math.sin(a) * r, casca(0, Math.asin(r))[1] - h, Math.cos(a) * r]);
  const folhas = Array.from({ length: FOLHAS }, (_, i) => (i / FOLHAS) * TAU + giro).sort((a, b) => Math.cos(a) - Math.cos(b));
  ctx.strokeStyle = cheio;
  for (const a of folhas) {
    const ida: Ponto[] = [];
    const volta: Ponto[] = [];
    const nervura: Ponto[] = [];
    for (let i = 0; i <= 12; i += 1) {
      const t = i / 12;
      const r = 0.05 + t * 0.6;
      const h = 0.05 + 0.1 * Math.sin(t * Math.PI);
      const largura = (0.15 * Math.sin(Math.PI * t ** 0.7) * (1 - t * 0.35)) / Math.max(0.25, r);
      ida.push(em(a - largura, r, h));
      volta.unshift(em(a + largura, r, h));
      nervura.push(em(a, r, h));
    }
    area(ctx, [...ida, ...volta], fundo);
    ctx.lineWidth = traco;
    ctx.stroke();
    if (miudo) continue;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    for (const p of nervura) ctx.lineTo(...p);
    ctx.stroke();
  }

  const [bx, by] = em(0, 0, 0.06);
  const e = R / 130;
  ctx.lineWidth = traco;
  ctx.fillStyle = fundo;
  ctx.beginPath();
  ctx.moveTo(bx - 7 * e, by + 3 * e);
  ctx.quadraticCurveTo(bx - 5 * e, by - 22 * e, bx + 6 * e, by - 38 * e);
  ctx.lineTo(bx + 17 * e, by - 33 * e);
  ctx.quadraticCurveTo(bx + 7 * e, by - 18 * e, bx + 7 * e, by + 3 * e);
  ctx.quadraticCurveTo(bx, by + 7 * e, bx - 7 * e, by + 3 * e);
  ctx.fill();
  ctx.stroke();
  if (miudo) {
    linha(ctx, bx + 6 * e, by - 38 * e, bx + 17 * e, by - 33 * e);
    return;
  }
  ctx.beginPath();
  ctx.ellipse(bx + 11.5 * e, by - 35.5 * e, 6 * e, 3 * e, 0.42, 0, TAU);
  ctx.fill();
  ctx.stroke();
}

export function horta(focos: () => number): (dt: number, pressa?: number) => { giro: number; cheios: number } {
  let cheios = focos() * POR_FOCO;
  let giro = 0;
  return (dt, pressa = 1) => {
    if (!REDUZ) giro += dt * 0.22 * pressa;
    const alvo = focos() * POR_FOCO;
    cheios = REDUZ || Math.abs(alvo - cheios) < 0.02 ? alvo : cheios + (alvo - cheios) * Math.min(1, dt * 2.5);
    return { giro, cheios };
  };
}

export function tomate(raiz: HTMLElement, sinal: AbortSignal, focos: () => number): void {
  const crescer = horta(focos);
  const alvo = raiz.closest("button") ?? raiz;
  let pressa = 1;
  tela(tecido(raiz), sinal, (ctx, W, H, dt) => {
    pressa += ((alvo.matches(":hover") ? 7 : 1) - pressa) * Math.min(1, dt * 4);
    const { giro, cheios } = crescer(dt, pressa);
    desenharTomate(ctx, W / 2, H * 0.56, Math.min(W * 0.46, H * 0.48), giro, cheios, { cheio: css("--tinta"), fundo: css("--papel") });
  });
}
