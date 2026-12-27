import { APOIO, FRACO, PAPEL, REDUZ, TINTA, area, css, linha, mola, nova, tecido, tela, traca, type Mola, type Ponto } from "./base";
import { estrela } from "./estrela";

export interface MundoDoMapa {
  nome: string;
  titulo: string;
  n: number;
  ok: number;
  aberto: boolean;
  feito: boolean;
  atual: boolean;
}

export interface NoDoMapa {
  id: string;
  nome: string;
  m: number;
  k: number;
  on: boolean;
  aberto: boolean;
  agora: boolean;
  outros: boolean;
  porta: boolean;
}

type No = NoDoMapa & { x: number; y: number; cheio: Mola; sobe: Mola; el: HTMLElement | null };
type Placa = MundoDoMapa & { x: number; y: number; w: number };

export interface Mapa {
  por: (mundos: readonly MundoDoMapa[], nos: readonly NoDoMapa[], escolhido: string | null, entrada: boolean) => void;
}

const VOLTA = Math.PI * 2;
const RECUO = 34;
const VAO = 14;
const ALTURA = 24;

function cadeado(ctx: CanvasRenderingContext2D, x: number, y: number, cor: string): void {
  const corpo: Ponto[] = [[x - 6.5, y - 3], [x + 6.5, y - 3], [x + 6.5, y + 6], [x - 6.5, y + 6]];
  ctx.strokeStyle = cor;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x - 4, y - 3);
  ctx.lineTo(x - 4, y - 7);
  ctx.arc(x, y - 7, 4, Math.PI, 0);
  ctx.lineTo(x + 4, y - 3);
  ctx.stroke();
  area(ctx, corpo, PAPEL);
  traca(ctx, corpo, cor);
  linha(ctx, x, y, x, y + 3);
}

function placa(ctx: CanvasRenderingContext2D, m: Placa, em: (u: number, v: number) => Ponto, mono: string): void {
  const cor = m.aberto ? TINTA : FRACO;
  const cheio = m.feito ? TINTA : PAPEL;
  const baixo = ([a, b]: Ponto): Ponto => [a, b + ALTURA];
  const A = em(0, 0);
  const B = em(1, 0);
  const C = em(1, 1);
  const F = em(0, 1);
  area(ctx, [A, B, C, F], PAPEL);
  area(ctx, [A, B, baixo(B), baixo(A)], cheio);
  area(ctx, [B, C, baixo(C), baixo(B)], cheio);
  ctx.save();
  ctx.beginPath();
  for (const p of [A, B, C, F]) ctx.lineTo(...p);
  ctx.clip();
  ctx.strokeStyle = cor;
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.2;
  for (const [q, [u, v]] of ([[0.3, 0.72], [0.74, 0.28]] as Ponto[]).entries()) {
    const [cx, cy] = em(u, v);
    for (let r = 1; r < 9; r += 1) {
      ctx.beginPath();
      for (let a = 0; a <= 40; a += 1) {
        const t = (a / 40) * VOLTA;
        const z = r * 17 * (1 + 0.16 * Math.sin(t * 3 + q * 2 + m.n) + 0.08 * Math.cos(t * 5 + r * 0.3));
        ctx.lineTo(cx + Math.cos(t) * z, cy + Math.sin(t) * z * 0.62);
      }
      ctx.stroke();
    }
  }
  ctx.restore();
  ctx.strokeStyle = m.feito ? PAPEL : cor;
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.5;
  for (let k = A[0] + 6; k < B[0]; k += 6) linha(ctx, k, A[1] + 3, k, A[1] + ALTURA - 3);
  for (let k = 1; k < 24; k += 1) {
    const [x, y] = em(1, k / 24);
    linha(ctx, x, y + 3, x, y + ALTURA - 3);
  }
  ctx.globalAlpha = 1;
  traca(ctx, [A, B, C, F], cor, 1.5);
  traca(ctx, [A, baixo(A), baixo(B), B], cor, 1.5, false);
  traca(ctx, [baixo(B), baixo(C), C], cor, 1.5, false);
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  ctx.font = `500 11px ${mono}`;
  ctx.fillStyle = m.atual ? TINTA : APOIO;
  ctx.fillText(m.nome.toUpperCase(), A[0], A[1] + ALTURA + 9);
  ctx.fillStyle = APOIO;
  ctx.font = `400 11px ${mono}`;
  ctx.fillText((m.aberto ? `${m.titulo} · ${m.ok}/${m.n - 1}` : `fechado · ${m.n - 1} fases`).toUpperCase(), A[0], A[1] + ALTURA + 24, m.w + RECUO - 6);
}

function porta(ctx: CanvasRenderingContext2D, n: No): void {
  const f = Math.max(0, Math.min(1, n.cheio.v));
  const cor = n.aberto ? TINTA : FRACO;
  const w = 21;
  const h = 52;
  const g = 9;
  const x = n.x;
  const y = n.y + 8 - n.sobe.v * 5;
  const arco = (r: number): Ponto[] => [
    [x - r, y],
    ...Array.from({ length: 17 }, (_, k): Ponto => {
      const a = Math.PI + (k / 16) * Math.PI;
      return [x + Math.cos(a) * r, y - h + 22 + Math.sin(a) * r];
    }),
    [x + r, y],
  ];
  const fora = arco(w);
  const tras = fora.map(([a, b]): Ponto => [a + g, b - 5]);
  area(ctx, tras, PAPEL);
  traca(ctx, tras, cor, 1.3);
  for (let k = 9; k < fora.length - 1; k += 1) area(ctx, [fora[k]!, fora[k + 1]!, tras[k + 1]!, tras[k]!], PAPEL);
  ctx.strokeStyle = cor;
  ctx.lineWidth = 1;
  for (let k = 8; k < fora.length; k += 1) linha(ctx, ...fora[k]!, ...tras[k]!);
  for (let k = y - 6; k > y - h + 24; k -= 6) linha(ctx, x + w, k, x + w + g, k - 5);
  area(ctx, fora, PAPEL);
  traca(ctx, fora, cor, 1.5);
  const vao = arco(w - 6);
  area(ctx, vao, n.aberto && f > 0.1 ? TINTA : PAPEL);
  traca(ctx, vao, cor, 1.3);
  const c = (w - 6) * 2 * (1 - f * 0.72);
  const x0 = x - w + 6;
  const topo = y - h + 24;
  const folha: Ponto[] = [[x0, y], [x0 + c, y + f * 5], [x0 + c, topo + f * 5], [x0, topo]];
  area(ctx, folha, PAPEL);
  traca(ctx, folha, cor, 1.2);
  ctx.globalAlpha = 0.5;
  for (const q of [0.25, 0.5, 0.75]) linha(ctx, x0 + c * q, topo + 2, x0 + c * q, y);
  ctx.globalAlpha = 1;
  if (!n.on) cadeado(ctx, x, y - 17, cor);
}

function disco(ctx: CanvasRenderingContext2D, n: No, R: number, sinal: string, mono: string): void {
  const f = n.cheio.v > 0.5;
  const alt = 8;
  const y = n.y - n.sobe.v * 6;
  const cor = n.aberto ? TINTA : FRACO;
  const fundo = f ? TINTA : PAPEL;
  const borda = n.agora ? sinal : cor;
  ctx.beginPath();
  ctx.moveTo(n.x - R, y);
  ctx.lineTo(n.x - R, y + alt);
  ctx.ellipse(n.x, y + alt, R, R / 2, 0, Math.PI, 0, true);
  ctx.lineTo(n.x + R, y);
  ctx.closePath();
  ctx.fillStyle = fundo;
  ctx.fill();
  ctx.strokeStyle = borda;
  ctx.lineWidth = n.agora ? 2 : 1.4;
  ctx.stroke();
  ctx.strokeStyle = f ? PAPEL : cor;
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.6;
  for (let k = 1; k < 12; k += 1) {
    const a = (k / 12) * Math.PI;
    const x = n.x + Math.cos(a) * R;
    const base = y + (Math.sin(a) * R) / 2;
    linha(ctx, x, base + 1, x, base + alt - 1);
  }
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.ellipse(n.x, y, R, R / 2, 0, 0, VOLTA);
  ctx.fillStyle = fundo;
  ctx.fill();
  ctx.strokeStyle = n.agora ? sinal : f ? PAPEL : cor;
  ctx.lineWidth = n.agora ? 2 : 1.4;
  ctx.stroke();
  if (n.outros) {
    ctx.strokeStyle = f ? PAPEL : borda;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(n.x, y, R * 0.76, R * 0.38, 0, 0, VOLTA);
    ctx.stroke();
  }
  if (!n.aberto) cadeado(ctx, n.x, y - 3, cor);
  else if (f) traca(ctx, [[n.x - 6, y], [n.x - 2, y + 3.5], [n.x + 6, y - 3.5]], PAPEL, 2, false);
  else if (!n.agora) {
    ctx.fillStyle = TINTA;
    ctx.font = `500 12px ${mono}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(n.k + 1), n.x, y + 0.5);
    ctx.textAlign = "left";
  }
}

export function mapa(peca: HTMLElement, sinal: AbortSignal, { aoEscolher }: { aoEscolher: (id: string) => void }): Mapa {
  const caixa = peca.querySelector<HTMLElement>(".nos32");
  let mundos: Placa[] = [];
  let nos: No[] = [];
  let sel: string | null = null;
  let volta = 0;
  const anda = nova(0);

  tela(tecido(peca), sinal, (ctx, W, H, dt, s) => {
    const primeiro = mundos[0];
    if (primeiro === undefined || nos.length === 0) return;
    const cereja = css("--sinal");
    const mono = css("--mono");
    const degrau = Math.min(26, H * 0.06);
    const fundo = H - degrau * (mundos.length - 1) - ALTURA - 104;
    const peso = mundos.reduce((t, m) => t + m.n + 1.4, 0);
    const util = W - RECUO - VAO * (mundos.length - 1) - 12;
    ctx.lineJoin = "round";
    mola(anda, dt, 26, 8);
    volta *= Math.exp(-dt * 1.4);
    let x = 2;
    for (const [i, m] of mundos.entries()) {
      m.w = (util * (m.n + 1.4)) / peso;
      m.x = x;
      m.y = H - 46 - ALTURA - i * degrau;
      x += m.w + VAO;
    }
    const em = (m: Placa, u: number, v: number): Ponto => [m.x + u * m.w + v * RECUO, m.y - v * fundo];
    for (const n of nos) {
      const m = mundos[n.m] ?? primeiro;
      mola(n.cheio, dt, 90, 9);
      mola(n.sobe, dt, 120, 10);
      n.sobe.alvo = n.id === sel ? 1 : 0;
      [n.x, n.y] = em(m, (n.k + 0.8 + (n.porta ? 0.45 : 0)) / (m.n + 1), 0.5 - 0.33 * Math.cos((n.k * Math.PI) / 2));
    }
    for (const m of mundos.toReversed()) placa(ctx, m, (u, v) => em(m, u, v), mono);
    ctx.lineCap = "round";
    for (const [i, n] of nos.entries()) {
      const p = nos[i + 1];
      if (p === undefined) break;
      const feito = n.on && p.on;
      const mx = (n.x + p.x) / 2;
      ctx.strokeStyle = n.aberto && p.aberto ? TINTA : FRACO;
      ctx.lineWidth = feito ? 5 : 2;
      ctx.setLineDash(feito ? [] : [1, 7]);
      ctx.beginPath();
      ctx.moveTo(n.x, n.y);
      ctx.bezierCurveTo(mx, n.y, mx, p.y, p.x, p.y);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.lineCap = "butt";
    const R = Math.min(18, ...mundos.map((m) => (m.w / (m.n + 1)) * 0.46));
    for (const n of nos.toSorted((a, b) => a.y - b.y)) {
      if (n.porta) porta(ctx, n);
      else disco(ctx, n, R, cereja, mono);
    }
    const v = Math.max(0, Math.min(nos.length - 1, anda.v));
    const a = nos[Math.floor(v)]!;
    const b = nos[Math.ceil(v)]!;
    const r = v % 1;
    const quica = REDUZ ? 0 : Math.abs(Math.sin(s * 2.2)) * 5;
    estrela(ctx, a.x + (b.x - a.x) * r, a.y + (b.y - a.y) * r - 27 - Math.sin(r * Math.PI) * 26 - quica - (a.porta ? 34 : 0), 25, REDUZ ? 0.3 : Math.sin(s * 0.9) * 0.4 + volta * VOLTA, PAPEL);
    for (const n of nos) {
      const t = `translate(${n.x.toFixed(1)}px, ${(n.porta ? n.y - 18 : n.y + 2).toFixed(1)}px) translate(-50%, -50%)`;
      if (n.el !== null && n.el.style.transform !== t) n.el.style.transform = t;
    }
  });
  caixa?.addEventListener(
    "click",
    (e) => {
      const id = e.target instanceof Element ? e.target.closest<HTMLElement>("button")?.dataset.no : undefined;
      if (id !== undefined) aoEscolher(id);
    },
    { signal: sinal },
  );

  return {
    por: (novos, lista, escolhido, entrada) => {
      mundos = novos.map((m) => ({ ...m, x: 0, y: 0, w: 0 }));
      nos = lista.map((l) => {
        const antes = entrada ? undefined : nos.find((n) => n.id === l.id);
        const no: No = { x: antes?.x ?? 0, y: antes?.y ?? 0, cheio: antes?.cheio ?? nova(0), sobe: antes?.sobe ?? nova(0), el: null, ...l };
        no.cheio.alvo = l.on ? 1 : 0;
        return no;
      });
      sel = escolhido;
      const i = nos.findIndex((n) => n.agora);
      const alvo = i === -1 ? Math.max(0, nos.length - 1) : i;
      if (alvo !== anda.alvo) volta = 1;
      anda.alvo = alvo;
      if (entrada) anda.v = Math.max(0, alvo - 1);
      if (caixa === null) return;
      while (caixa.children.length > nos.length) caixa.lastElementChild?.remove();
      while (caixa.children.length < nos.length) {
        const b = document.createElement("button");
        b.type = "button";
        caixa.append(b);
      }
      for (const [k, n] of nos.entries()) {
        const el = caixa.children[k];
        if (!(el instanceof HTMLElement)) continue;
        n.el = el;
        el.dataset.no = n.id;
        el.title = n.nome;
        el.setAttribute("aria-label", `${n.nome}, ${n.on ? "feita" : n.agora ? "agora" : n.aberto ? "aberta" : "fechada"}`);
        el.setAttribute("aria-pressed", String(n.id === sel));
        el.classList.toggle("porta", n.porta);
      }
    },
  };
}
