import { REDUZ } from "../efeitos";

export { REDUZ };

export type Ponto = [number, number];

export interface Mola {
  v: number;
  d: number;
  alvo: number;
}

export interface Rotulo {
  rot: string;
  txt: string;
  cls?: string | undefined;
  nome?: string | undefined;
  dados?: Record<string, string> | undefined;
  aoClicar?: (() => void) | undefined;
}

export interface Posto {
  y: number;
  ry: number;
  el: HTMLElement | null;
}

export type Marcado<T extends Rotulo> = T & Posto;

export let TINTA = "#161616";
export let APOIO = "#5b5a55";
export let APAGADO = "#c8c5be";
export let FRACO = "#aaa69c";
export let PAPEL = "#e7e4de";

export const css = (nome: string): string => getComputedStyle(document.documentElement).getPropertyValue(nome).trim();

export function lerCores(): void {
  TINTA = css("--peca");
  APOIO = css("--tinta-2");
  APAGADO = css("--apagado");
  FRACO = css("--fraco");
  PAPEL = css("--papel");
}

export function tecido(raiz: HTMLElement): HTMLCanvasElement {
  const achado = raiz.querySelector("canvas");
  if (achado === null) throw new Error("falta o canvas da peça");
  return achado;
}

export const noBotao = (e: Event): boolean => e.target instanceof Element && e.target.closest("button") !== null;

export function tela(cv: HTMLCanvasElement, sinal: AbortSignal, desenhar: (ctx: CanvasRenderingContext2D, W: number, H: number, dt: number, s: number) => void): void {
  const ctx = cv.getContext("2d");
  if (ctx === null) return;
  let W = 0;
  let H = 0;
  const ajustar = () => {
    const d = Math.min(2, devicePixelRatio || 1);
    W = cv.clientWidth;
    H = cv.clientHeight;
    cv.width = W * d;
    cv.height = H * d;
    ctx.setTransform(d, 0, 0, d, 0, 0);
  };
  const observador = new ResizeObserver(ajustar);
  observador.observe(cv);
  let t0 = performance.now();
  let quadro = 0;
  const passo = (t: number) => {
    quadro = requestAnimationFrame(passo);
    if (W === 0 || H === 0) {
      t0 = t;
      return;
    }
    const dt = Math.max(0, Math.min(0.04, (t - t0) / 1000));
    t0 = t;
    ctx.clearRect(0, 0, W, H);
    desenhar(ctx, W, H, dt, REDUZ ? 0 : t / 1000);
  };
  quadro = requestAnimationFrame(passo);
  sinal.addEventListener("abort", () => {
    cancelAnimationFrame(quadro);
    observador.disconnect();
  });
}

export const nova = (alvo: number): Mola => ({ v: 0, d: 0, alvo });

export function mola(o: Mola, dt: number, k = 40, a = 7): void {
  if (REDUZ) {
    o.v = o.alvo;
    return;
  }
  o.d += ((o.alvo - o.v) * k - o.d * a) * dt;
  o.v += o.d * dt;
}

export function linha(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number): void {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

export function ponto(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, cor: string): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 6.3);
  ctx.fillStyle = cor;
  ctx.fill();
}

export function area(ctx: CanvasRenderingContext2D, ps: readonly Ponto[], cor: string): void {
  ctx.beginPath();
  for (const [x, y] of ps) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fillStyle = cor;
  ctx.fill();
}

export function traca(ctx: CanvasRenderingContext2D, ps: readonly Ponto[], cor: string, largura = 1.4, fecha = true): void {
  ctx.beginPath();
  for (const [x, y] of ps) ctx.lineTo(x, y);
  if (fecha) ctx.closePath();
  ctx.strokeStyle = cor;
  ctx.lineWidth = largura;
  ctx.stroke();
}

export function chamada(ctx: CanvasRenderingContext2D, x: number, y: number, xm: number, xf: number, yf: number): void {
  ctx.strokeStyle = TINTA;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(Math.max(x, xm), y);
  ctx.lineTo(xf, yf);
  ctx.stroke();
}

export interface Mouse {
  x: number;
  y: number;
  dentro: boolean;
}

export function mouseEm(el: HTMLElement, sinal: AbortSignal): Mouse {
  const m: Mouse = { x: 0, y: 0, dentro: false };
  el.addEventListener(
    "pointermove",
    (e) => {
      const b = el.getBoundingClientRect();
      m.x = e.clientX - b.left;
      m.y = e.clientY - b.top;
      m.dentro = true;
    },
    { signal: sinal },
  );
  el.addEventListener(
    "pointerleave",
    () => {
      m.dentro = false;
    },
    { signal: sinal },
  );
  return m;
}

export function espalha<T extends Pick<Posto, "y" | "ry">>(ps: T[], min: number, de: number, ate: number): T[] {
  ps.sort((a, b) => a.y - b.y);
  let chao = de;
  for (const p of ps) {
    p.ry = Math.max(p.y, chao);
    chao = p.ry + min;
  }
  let teto = ate;
  for (const p of ps.toReversed()) {
    p.ry = Math.min(p.ry, teto);
    teto = p.ry - min;
  }
  return ps;
}

const cliques = new WeakMap<Element, () => void>();

export function rotulos(peca: HTMLElement, ps: readonly Marcado<Rotulo>[]): void {
  const el = peca.querySelector<HTMLElement>(".rots20");
  if (el === null) return;
  const chave = ps.map((p) => `${JSON.stringify(p.dados ?? {})}|${p.rot}|${p.txt}|${p.cls ?? ""}|${p.nome ?? ""}|${p.aoClicar !== undefined}`).join("¦");
  if (el.dataset.chave !== chave) {
    el.dataset.chave = chave;
    el.replaceChildren(
      ...ps.map((p) => {
        const no = document.createElement(p.aoClicar === undefined ? "span" : "button");
        no.className = `rot20 ${p.cls ?? ""}`.trim();
        if (p.txt !== "") no.title = p.txt;
        if (no instanceof HTMLButtonElement) {
          no.type = "button";
          no.addEventListener("click", () => cliques.get(no)?.());
        }
        if (p.nome !== undefined) no.setAttribute("aria-label", p.nome);
        Object.assign(no.dataset, p.dados ?? {});
        if (p.rot !== "") {
          const r = document.createElement("span");
          r.className = "mono";
          r.textContent = p.rot;
          no.append(r);
        }
        if (p.txt !== "") {
          const t = document.createElement("b");
          t.textContent = p.txt;
          no.append(t);
        }
        return no;
      }),
    );
  }
  ps.forEach((p, i) => {
    const no = el.children[i];
    p.el = no instanceof HTMLElement ? no : null;
    if (p.el !== null && p.aoClicar !== undefined) cliques.set(p.el, p.aoClicar);
  });
}

export function poeRot(p: Pick<Posto, "ry" | "el">): void {
  if (p.el === null) return;
  const t = `translateY(${p.ry.toFixed(1)}px) translateY(-50%)`;
  if (p.el.style.transform !== t) p.el.style.transform = t;
}
