import { REDUZ } from "./efeitos";

type V3 = [number, number, number];
type V2 = [number, number];

interface Braco {
  dir: V2;
  L: number;
}

interface Face {
  braco: number;
  frente: number;
  C: V3;
  I: V3;
  Q: V3;
  T: V3;
}

const NS = "http://www.w3.org/2000/svg";
const BRACOS: Braco[] = [
  { dir: [0, -1], L: 0.8 },
  { dir: [1, 0], L: 0.7 },
  { dir: [0, 1], L: 1.0 },
  { dir: [-1, 0], L: 0.7 },
];
const INTERNO = 0.16;
const LARGURA = 0.19;
const ONDE = 0.26;
const ALTURA = 0.2;
const VIEWBOX = "-1.1 -1.0 2.2 2.2";

const FACES: Face[] = BRACOS.flatMap((b, braco) => {
  const [dx, dy] = b.dir;
  const T: V3 = [dx * b.L, dy * b.L, 0];
  return [-1, 1].flatMap((lado) => {
    const px = -dy * lado;
    const py = dx * lado;
    const r = INTERNO / Math.SQRT2;
    const I: V3 = [(dx + px) * r, (dy + py) * r, 0];
    const Q: V3 = [dx * b.L * ONDE + px * LARGURA, dy * b.L * ONDE + py * LARGURA, 0];
    return [1, -1].map((frente): Face => ({ braco, frente, C: [0, 0, ALTURA * frente], I, Q, T }));
  });
});

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cruz = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const pont = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a: V3): V3 => {
  const m = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / m, a[1] / m, a[2] / m];
};
const esc = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
const f4 = (n: number): string => n.toFixed(4);

function rotacao(ry: number, rx: number, rz: number): (v: V3) => V3 {
  const cy = Math.cos(ry);
  const sy = Math.sin(ry);
  const cx = Math.cos(rx);
  const sx = Math.sin(rx);
  const cz = Math.cos(rz);
  const sz = Math.sin(rz);
  return ([x0, y0, z0]) => {
    const x1 = x0 * cy + z0 * sy;
    const z1 = -x0 * sy + z0 * cy;
    const y2 = y0 * cx - z1 * sx;
    const z2 = y0 * sx + z1 * cx;
    return [x1 * cz - y2 * sz, x1 * sz + y2 * cz, z2];
  };
}

function normal(f: Face): V3 {
  const n = norm(cruz(sub(f.I, f.C), sub(f.T, f.C)));
  return n[2] * f.frente < 0 ? esc(n, -1) : n;
}

function sombra(n: V3, L: V3): { v: number; esp: number } {
  const H = norm([L[0], L[1], L[2] + 1]);
  const dif = Math.max(0, pont(n, L));
  const esp = Math.pow(Math.max(0, pont(n, H)), 18);
  const amb = 0.5 - 0.5 * n[1];
  const borda = Math.pow(1 - Math.abs(n[2]), 2);
  return { v: Math.min(1, 0.02 + 0.06 * amb + 0.62 * dif * dif + 1.1 * esp + 0.25 * borda * amb), esp };
}

const cinza = (v: number): string => {
  const c = Math.max(0, Math.min(1, v));
  return `rgb(${[18, 18, 18].map((d, i) => Math.round(d + (([246, 245, 240][i] ?? 255) - d) * c)).join(",")})`;
};

const caminhoFace = (C: V3, I: V3, Q: V3, T: V3): string => `M${f4(C[0])} ${f4(C[1])}L${f4(I[0])} ${f4(I[1])}Q${f4(Q[0])} ${f4(Q[1])} ${f4(T[0])} ${f4(T[1])}Z`;

export function svgPlano(claro: string, escuro: string, fundo: string | null): string {
  const faces = FACES.filter((f) => f.frente === 1)
    .map((f, i) => {
      const luz = (f.braco + (i % 2)) % 2 === 0;
      const c = luz ? claro : escuro;
      return `<path d="${caminhoFace(f.C, f.I, f.Q, f.T)}" fill="${c}" stroke="${c}" stroke-width=".004"/>`;
    })
    .join("");
  const bg = fundo === null ? "" : `<rect x="-1.1" y="-1" width="2.2" height="2.2" rx=".42" fill="${fundo}"/>`;
  return `<svg xmlns="${NS}" viewBox="${VIEWBOX}">${bg}<g transform="translate(0 -.1) scale(.86)">${faces}</g></svg>`;
}

export function definirFavicon(): void {
  let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (link === null) {
    link = document.createElement("link");
    link.rel = "icon";
    document.head.append(link);
  }
  link.href = `data:image/svg+xml,${encodeURIComponent(svgPlano("#f2f1ec", "#6f6e69", "#0e0e0e"))}`;
}

export interface Estrela {
  girar: () => void;
  entrar: () => void;
  destruir: () => void;
}

export interface OpcoesEstrela {
  entrada?: boolean;
  balanco?: boolean;
  ganho?: number;
  giraSempre?: boolean;
}

export function criarEstrela(raiz: HTMLElement, { entrada = true, balanco = true, ganho = 1, giraSempre = false }: OpcoesEstrela = {}): Estrela {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", VIEWBOX);
  svg.setAttribute("class", "estrela-svg");
  svg.setAttribute("aria-hidden", "true");
  const uid = `e${Math.random().toString(36).slice(2, 8)}`;
  const defs = document.createElementNS(NS, "defs");
  const grupo = document.createElementNS(NS, "g");
  grupo.setAttribute("transform", "translate(0 -.1)");
  const fatias = FACES.map((f, i) => {
    const gr = document.createElementNS(NS, "linearGradient");
    gr.id = `${uid}g${i}`;
    gr.setAttribute("gradientUnits", "userSpaceOnUse");
    const stops = [0, 0.55, 1].map((o) => {
      const s = document.createElementNS(NS, "stop");
      s.setAttribute("offset", String(o));
      gr.append(s);
      return s;
    });
    defs.append(gr);
    const p = document.createElementNS(NS, "path");
    p.setAttribute("fill", `url(#${gr.id})`);
    p.setAttribute("stroke-width", ".006");
    p.setAttribute("stroke-linejoin", "round");
    return { f, gr, stops, p, n0: normal(f) };
  });
  const faisca = document.createElementNS(NS, "g");
  const faiscaIn = document.createElementNS(NS, "g");
  const brilho = document.createElementNS(NS, "path");
  brilho.setAttribute("d", "M0 -.22Q.012 -.012 .22 0Q.012 .012 0 .22Q-.012 .012 -.22 0Q-.012 -.012 0 -.22Z");
  brilho.setAttribute("fill", "#fff");
  const halo = document.createElementNS(NS, "circle");
  halo.setAttribute("r", ".09");
  halo.setAttribute("fill", "rgba(255,90,31,.45)");
  faiscaIn.append(halo, brilho);
  faiscaIn.style.cssText = "transform-box: fill-box; transform-origin: center; opacity: 0";
  faisca.append(faiscaIn);
  svg.append(defs, grupo, faisca);
  raiz.append(svg);

  const t0 = performance.now();
  const est = { ry: 0, vy: 0, rx: 0, vx: 0, giros: 0, entrada: entrada && !REDUZ ? t0 : -1e9, esfria: 0, vivo: true, ant: 0, pontas: [] as V2[] };
  const volta = (t: number): number => 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2);

  const brilhar = (k: number, forca: number): void => {
    if (REDUZ) return;
    const b = BRACOS[k] ?? BRACOS[2];
    if (b === undefined) return;
    const p = est.pontas[k] ?? [b.dir[0] * b.L * 0.55, b.dir[1] * b.L * 0.55];
    faisca.setAttribute("transform", `translate(${f4(p[0])} ${f4(p[1] - 0.1)})`);
    faiscaIn.animate(
      [
        { transform: "scale(0) rotate(-45deg)", opacity: 0 },
        { transform: `scale(${forca}) rotate(0deg)`, opacity: 1, offset: 0.35 },
        { transform: "scale(0) rotate(45deg)", opacity: 0 },
      ],
      { duration: 900, easing: "cubic-bezier(.2,.7,.3,1)" },
    );
  };

  const quadro = (agora: number): void => {
    if (!est.vivo) return;
    const dt = Math.min(0.05, est.ant === 0 ? 0 : (agora - est.ant) / 1000);
    est.ant = agora;
    const t = (agora - t0) / 1000;
    const ent = (agora - est.entrada) / 1000;
    const alvoY = (REDUZ ? 0 : Math.sin(t * 0.55) * 0.42 + Math.sin(t * 1.7) * 0.06) + est.giros * Math.PI * 2 + (giraSempre ? t * 2.4 : 0);
    const alvoX = REDUZ ? 0 : Math.sin(t * 0.4) * 0.12;
    est.vy += ((alvoY - est.ry) * 70 - est.vy * 11) * dt;
    est.ry += est.vy * dt;
    est.vx += ((alvoX - est.rx) * 70 - est.vx * 11) * dt;
    est.rx += est.vx * dt;
    const rz = balanco && !REDUZ ? Math.sin(t * 1.25) * 0.035 : 0;
    const giroEntrada = ent < 1.4 ? (1 - Math.min(1, ent / 1.2)) * -Math.PI * 1.5 : 0;
    const rot = rotacao(est.ry + giroEntrada, est.rx, rz);
    const az = -2.15 + (REDUZ ? 0 : Math.sin(t * 0.23) * 0.35);
    const L = norm([Math.cos(az) * 0.7, Math.sin(az) * 0.7, 0.72]);
    const visiveis: { p: SVGPathElement; z: number }[] = [];
    let maxEsp = 0;
    let maxK = 0;
    for (const s of fatias) {
      const { f } = s;
      const e = ent < 1.4 ? Math.max(0, volta(Math.max(0, Math.min(1, (ent - 0.1 - f.braco * 0.09) / 0.65)))) : 1;
      const C = rot([f.C[0], f.C[1], f.C[2] * Math.min(1, e)]);
      const I = rot(esc(f.I, Math.sqrt(Math.min(1, e))));
      const Q = rot(esc(f.Q, e));
      const T = rot(esc(f.T, e));
      const n = rot(s.n0);
      est.pontas[f.braco] = [T[0] * 0.62, T[1] * 0.62];
      if (n[2] <= 0.001 || e <= 0) {
        s.p.style.display = "none";
        continue;
      }
      s.p.style.display = "";
      const sv = sombra(n, L);
      const v = Math.min(1, sv.v * ganho + (ganho - 1) * 0.08);
      if (sv.esp > maxEsp) {
        maxEsp = sv.esp;
        maxK = f.braco;
      }
      s.p.setAttribute("d", caminhoFace(C, I, Q, T));
      s.gr.setAttribute("x1", f4(C[0]));
      s.gr.setAttribute("y1", f4(C[1]));
      s.gr.setAttribute("x2", f4(T[0]));
      s.gr.setAttribute("y2", f4(T[1]));
      s.stops[0]?.setAttribute("stop-color", cinza(v + 0.16));
      s.stops[1]?.setAttribute("stop-color", cinza(v));
      s.stops[2]?.setAttribute("stop-color", cinza(v * 0.55 - 0.02));
      s.p.setAttribute("stroke", cinza(v * 0.85));
      visiveis.push({ p: s.p, z: (C[2] + I[2] + T[2]) / 3 });
    }
    visiveis.sort((a, b) => a.z - b.z).forEach(({ p }) => grupo.append(p));
    if (maxEsp > 0.82 && agora > est.esfria && ent > 1.4) {
      est.esfria = agora + 2600;
      brilhar(maxK, 0.8);
    }
    if (!document.hidden) requestAnimationFrame(quadro);
    else window.setTimeout(() => requestAnimationFrame(quadro), 500);
  };
  requestAnimationFrame(quadro);

  return {
    girar: () => {
      est.giros += 1;
      window.setTimeout(() => brilhar(2, 1.1), 520);
    },
    entrar: () => {
      est.entrada = REDUZ ? -1e9 : performance.now();
    },
    destruir: () => {
      est.vivo = false;
      svg.remove();
    },
  };
}

export function matrizDeEstrela(canvas: HTMLCanvasElement, colunas = 25): () => void {
  const g = canvas.getContext("2d");
  if (g === null) return () => undefined;
  const dpr = window.devicePixelRatio || 1;
  const r = canvas.getBoundingClientRect();
  canvas.width = r.width * dpr;
  canvas.height = r.height * dpr;
  const W = canvas.width;
  const H = canvas.height;
  const passo = W / colunas;
  const linhas = Math.floor(H / passo);
  const escala = W / 2.2;
  const L = norm([-0.45, -0.6, 0.66]);
  const caminhos = FACES.filter((f) => f.frente === 1).map((f) => ({ p: new Path2D(caminhoFace(f.C, f.I, f.Q, f.T)), v: sombra(normal(f), L).v }));
  const pontos: { x: number; y: number; v: number; d: number }[] = [];
  for (let j = 0; j < linhas; j += 1) {
    for (let i = 0; i < colunas; i += 1) {
      const x = (i + 0.5) * passo;
      const y = (j + 0.5) * passo;
      const ux = x / escala - 1.1;
      const uy = y / escala - 0.9;
      const achado = caminhos.find((c) => g.isPointInPath(c.p, ux, uy));
      if (achado !== undefined) pontos.push({ x, y, v: achado.v, d: Math.random() * 0.8 + Math.hypot(ux, uy) * 0.5 });
    }
  }
  const t0 = performance.now();
  let vivo = true;
  const quadro = (agora: number): void => {
    if (!vivo) return;
    const t = (agora - t0) / 1000;
    g.clearRect(0, 0, W, H);
    for (const p of pontos) {
      const a = REDUZ ? 1 : Math.max(0, Math.min(1, (t - p.d) / 0.25));
      const pisca = a < 1 && Math.random() < 0.3 ? 0.2 : 1;
      const onda = REDUZ ? 0 : Math.pow(Math.max(0, Math.sin(t * 2.2 - (p.x / W) * 5 - (p.y / H) * 3)), 8) * 0.5;
      g.fillStyle = `rgba(255,255,255,${(0.32 + 0.68 * Math.min(1, p.v * 1.3 + onda)) * a * pisca})`;
      g.beginPath();
      g.arc(p.x, p.y, passo * 0.38, 0, Math.PI * 2);
      g.fill();
    }
    requestAnimationFrame(quadro);
  };
  requestAnimationFrame(quadro);
  return () => {
    vivo = false;
  };
}
