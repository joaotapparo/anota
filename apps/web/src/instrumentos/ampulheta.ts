import { area, linha, ponto, type Ponto } from "./base";
import type { Tinta } from "./tomate";

const TAU = Math.PI * 2;
const TOPO = 0.86;
const TAMPA = 0.62;
const ALTURA = 0.09;
const ACHATA = 0.2;
const CARGA = 0.72;
const PASSOS = 120;
const FIOS = 18;
const CEREJA = "#f5103f";

const suave = (t: number): number => {
  const v = Math.max(0, Math.min(1, t));
  return v * v * (3 - 2 * v);
};

function raio(y: number): number {
  const t = Math.abs(y) / TOPO;
  return 0.035 + 0.5 * Math.sin((Math.min(1, t / 0.74) * Math.PI) / 2) ** 1.7 * (1 - 0.1 * suave((t - 0.7) / 0.3));
}

const ALTURAS = Array.from({ length: PASSOS + 1 }, (_, i) => (i / PASSOS) * TOPO);
const VOLUME = ALTURAS.reduce((t, y) => t + raio(y) ** 2, 0);

function nivel(ordem: readonly number[], parte: number): number {
  let soma = 0;
  for (const y of ordem) {
    soma += raio(y) ** 2;
    if (soma >= VOLUME * CARGA * parte) return y;
  }
  return ordem.at(-1) ?? 0;
}

export function desenharAmpulheta(ctx: CanvasRenderingContext2D, cx: number, cy: number, R: number, resta: number, correndo: boolean, s: number, { cheio, fundo }: Tinta): void {
  const X = (y: number, a: number): Ponto => [cx + raio(y) * Math.sin(a) * R, cy + (y + raio(y) * Math.cos(a) * ACHATA) * R];
  const elipse = (y: number, r: number, de = 0, ate = TAU) => ctx.ellipse(cx, cy + y * R, r * R, r * ACHATA * R, 0, de, ate);
  const corpo = (y0: number, y1: number): Ponto[] => {
    const e: Ponto[] = [];
    const d: Ponto[] = [];
    for (let i = 0; i <= 50; i += 1) {
      const y = y0 + ((y1 - y0) * i) / 50;
      e.push([cx - raio(y) * R, cy + y * R]);
      d.unshift([cx + raio(y) * R, cy + y * R]);
    }
    return [...e, ...d];
  };
  const fios = (y0: number, y1: number, cor: string, forca: number, frente: boolean) => {
    ctx.strokeStyle = cor;
    ctx.lineWidth = 0.9;
    ctx.globalAlpha = forca;
    for (let i = 0; i < FIOS; i += 1) {
      const a = (i / FIOS) * TAU + s * 0.12;
      if (Math.cos(a) > 0 !== frente) continue;
      ctx.beginPath();
      for (let j = 0; j <= 40; j += 1) ctx.lineTo(...X(y0 + ((y1 - y0) * j) / 40, a));
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  };
  const tampa = (y: number) => {
    ctx.fillStyle = fundo;
    ctx.strokeStyle = cheio;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    elipse(y + ALTURA, TAMPA, 0, Math.PI);
    ctx.lineTo(cx - TAMPA * R, cy + y * R);
    ctx.ellipse(cx, cy + y * R, TAMPA * R, TAMPA * ACHATA * R, 0, Math.PI, 0, true);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 0.8;
    ctx.globalAlpha = 0.6;
    for (let i = 1; i < 44; i += 1) {
      const a = (i / 44) * Math.PI;
      const x = cx + Math.cos(a) * TAMPA * R;
      const z = Math.sin(a) * TAMPA * ACHATA;
      linha(ctx, x, cy + (y + z) * R, x, cy + (y + ALTURA + z) * R);
    }
    ctx.globalAlpha = 1;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    elipse(y, TAMPA);
    ctx.fill();
    ctx.stroke();
  };

  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  tampa(TOPO);
  fios(-TOPO, TOPO, cheio, 0.22, false);

  const deCima = -nivel(ALTURAS, resta);
  const deBaixo = nivel(ALTURAS.toReversed(), 1 - resta);
  if (resta > 0.002) {
    area(ctx, corpo(deCima, 0), cheio);
    ctx.beginPath();
    elipse(deCima, raio(deCima));
    ctx.fill();
    ctx.strokeStyle = fundo;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.globalAlpha = 0.4;
    for (const z of [0.75, 0.5, 0.25]) {
      ctx.beginPath();
      elipse(deCima + (1 - z) * raio(deCima) * ACHATA * 0.5, raio(deCima) * z);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    fios(deCima, -0.03, fundo, 0.5, true);
  }
  const larg = raio(deBaixo);
  const monte = Math.min(0.16, larg * 0.42) * Math.min(1, (1 - resta) * 12);
  if (resta < 0.998) {
    area(ctx, corpo(deBaixo, TOPO), cheio);
    ctx.beginPath();
    elipse(TOPO, raio(TOPO), 0, Math.PI);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - larg * R, cy + deBaixo * R);
    ctx.quadraticCurveTo(cx - larg * R * 0.3, cy + (deBaixo - monte * 0.5) * R, cx, cy + (deBaixo - monte) * R);
    ctx.quadraticCurveTo(cx + larg * R * 0.3, cy + (deBaixo - monte * 0.5) * R, cx + larg * R, cy + deBaixo * R);
    elipse(deBaixo, larg, 0, Math.PI);
    ctx.fill();
    fios(deBaixo, TOPO, fundo, 0.5, true);
  }
  if (correndo && resta > 0) {
    ctx.strokeStyle = CEREJA;
    ctx.lineWidth = 2.4;
    ctx.setLineDash([7, 4]);
    ctx.lineDashOffset = -s * 26;
    linha(ctx, cx, cy, cx, cy + (deBaixo - monte) * R);
    ctx.setLineDash([]);
  }
  ponto(ctx, cx, cy, 4.5, CEREJA);
  fios(-TOPO, deCima, cheio, 0.55, true);
  fios(0.03, Math.max(0.03, deBaixo), cheio, 0.55, true);
  ctx.strokeStyle = cheio;
  ctx.lineWidth = 1.6;
  for (const lado of [-1, 1]) {
    ctx.beginPath();
    for (let i = 0; i <= PASSOS; i += 1) {
      const y = -TOPO + (2 * TOPO * i) / PASSOS;
      ctx.lineTo(cx + lado * raio(y) * R, cy + y * R);
    }
    ctx.stroke();
  }
  tampa(-TOPO - ALTURA);
}
