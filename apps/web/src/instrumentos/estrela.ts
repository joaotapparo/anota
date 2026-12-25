import { APAGADO, area, css, linha, REDUZ, tecido, tela, TINTA, type Ponto } from "./base";

type Vetor = [number, number, number];

interface Face {
  n: Vetor;
  borda: Vetor[];
  crista: Vetor[];
  cheia: boolean;
}

export interface Traco {
  traca?: number;
  risca?: number;
  enche?: number;
  n?: number;
  grossura?: number;
}

export type Pontas = [Ponto, Ponto, Ponto, Ponto];

const BRACOS: Vetor[] = [
  [0, -1, 0.8],
  [1, 0, 0.72],
  [0, 1, 1],
  [-1, 0, 0.72],
];

const subtrai = (a: Vetor, b: Vetor): Vetor => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

function face([dx, dy, L]: Vetor, k: number, lado: number, frente: number): Face {
  const px = -dy * lado;
  const py = dx * lado;
  const r = 0.13;
  const I: Vetor = [(dx + px) * r, (dy + py) * r, 0];
  const Q: Vetor = [dx * L * 0.26 + px * 0.2, dy * L * 0.26 + py * 0.2, 0];
  const T: Vetor = [dx * L, dy * L, 0];
  const C: Vetor = [0, 0, 0.24 * frente];
  const u = subtrai(I, C);
  const v = subtrai(T, C);
  let n: Vetor = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  if (n[2] * frente < 0) n = [-n[0], -n[1], -n[2]];
  const curva = (t: number, j: 0 | 1): number => (1 - t) * (1 - t) * I[j] + 2 * (1 - t) * t * Q[j] + t * t * T[j];
  const borda = Array.from({ length: 9 }, (_, i): Vetor => [curva(i / 8, 0), curva(i / 8, 1), 0]);
  const crista = Array.from({ length: 9 }, (_, i): Vetor => [C[0] + ((T[0] - C[0]) * i) / 8, C[1] + ((T[1] - C[1]) * i) / 8, C[2] + ((T[2] - C[2]) * i) / 8]);
  return { n, borda, crista, cheia: (k + (lado > 0 ? 1 : 0)) % 2 === 0 };
}

const FACES = BRACOS.flatMap((b, k) => [-1, 1].flatMap((lado) => [1, -1].map((frente) => face(b, k, lado, frente))));

const entre = (a: Ponto, b: Ponto, r: number): Ponto => [a[0] + (b[0] - a[0]) * r, a[1] + (b[1] - a[1]) * r];

export function parte(ctx: CanvasRenderingContext2D, ps: readonly Ponto[], f: number): void {
  if (f <= 0) return;
  const n = (ps.length - 1) * Math.min(1, f);
  const c = Math.floor(n);
  ctx.beginPath();
  for (const p of ps.slice(0, c + 1)) ctx.lineTo(...p);
  const a = ps[c];
  const b = ps[c + 1];
  if (n > c && a !== undefined && b !== undefined) ctx.lineTo(...entre(a, b, n - c));
  ctx.stroke();
}

export function estrela(ctx: CanvasRenderingContext2D, cx: number, cy: number, esc: number, ry: number, papel: string, { traca = 1, risca = 1, enche = 1, n = 8, grossura = 1.1 }: Traco = {}): Pontas {
  const c = Math.cos(ry);
  const q = Math.sin(ry);
  const crx = Math.cos(0.16);
  const srx = Math.sin(0.16);
  const gira = ([x, y, z]: Vetor): Vetor => {
    const X = x * c + z * q;
    const Z = -x * q + z * c;
    return [X, y * crx - Z * srx, y * srx + Z * crx];
  };
  const P = (p: Vetor): Ponto => {
    const r = gira(p);
    return [cx + r[0] * esc, cy + r[1] * esc];
  };
  const em = (ps: Ponto[], i: number): Ponto => {
    const j = (i / n) * 8;
    const a = Math.min(7, Math.floor(j));
    return entre(ps[a]!, ps[a + 1]!, j - a);
  };
  FACES.filter((f) => gira(f.n)[2] > 0.002).forEach((f, o) => {
    const b = f.borda.map(P);
    const k = f.crista.map(P);
    const fase = (v: number) => Math.max(0, Math.min(1, v * 1.6 - (o % 8) * 0.075));
    const tr = fase(traca);
    const ri = fase(risca);
    const en = f.cheia ? fase(enche) : 0;
    const contorno = [k[0]!, ...b, k[8]!];
    ctx.strokeStyle = TINTA;
    if (tr >= 1) area(ctx, contorno, papel);
    if (en > 0) area(ctx, [...k, ...b.map((p, i) => entre(k[i]!, p, en)).reverse()], TINTA);
    ctx.lineWidth = grossura;
    if (tr >= 1) {
      ctx.beginPath();
      for (const p of contorno) ctx.lineTo(...p);
      ctx.closePath();
      ctx.stroke();
    } else {
      parte(ctx, k, tr);
      parte(ctx, b, tr);
    }
    ctx.lineWidth = 0.8;
    for (let i = 1; i < n; i += 1) {
      const v = Math.max(0, Math.min(1, ri * 2 - i / n));
      if (v === 0) continue;
      const A = em(k, i);
      ctx.strokeStyle = en > 0.98 ? papel : TINTA;
      ctx.globalAlpha = 0.55;
      linha(ctx, ...A, ...entre(A, em(b, i), v));
      ctx.globalAlpha = 1;
    }
  });
  return [P([0, -0.8, 0]), P([0.72, 0, 0]), P([0, 1, 0]), P([-0.72, 0, 0])];
}

export function prancheta(peca: HTMLElement, sinal: AbortSignal): void {
  tela(tecido(peca), sinal, (ctx, W, H, _, s) => {
    const cx = W * 0.7;
    const cy = H * 0.47;
    const e = Math.min(H * 0.4, W * 0.23);
    ctx.strokeStyle = APAGADO;
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 5]);
    linha(ctx, cx, cy - e * 0.95, cx, cy + e * 1.12);
    linha(ctx, cx - e * 0.9, cy, cx + e * 0.9, cy);
    ctx.setLineDash([]);
    for (const r of [0.72, 0.8, 1]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r * e, 0, 6.3);
      ctx.stroke();
    }
    estrela(ctx, cx, cy, e, REDUZ ? 0.25 : Math.sin(s * 0.6) * 0.38, css("--papel"), { enche: 0, n: 22, grossura: 1.6 });
  });
}
