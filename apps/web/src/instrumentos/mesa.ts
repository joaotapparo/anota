import { PAPEL, REDUZ, TINTA, area, css, linha, mola, nova, tecido, tela, traca, type Mola, type Ponto } from "./base";

export interface Controle {
  id: string;
  nivel: number;
  real: number;
}

export interface Medidor {
  id: string;
  pede: readonly string[];
  passa: boolean;
}

export interface Mesa {
  por: (controles: readonly Controle[], medidores: readonly Medidor[], sel: string | null) => void;
}

interface Eventos {
  aoMexer: (id: string, nivel: number) => void;
  aoTocar: (id: string) => void;
}

type Vivo = Controle & { m: Mola; g: Mola; u: number };
type Coluna = Medidor & { luz: Mola; x: number };

const FUNDO = 56;
const FRENTE = 20;
const casa = (nivel: number): number => 0.16 + nivel * 0.3;
const limitar = (n: number): number => Math.max(0, Math.min(2, Math.round(n)));

export function mesa(peca: HTMLElement, sinal: AbortSignal, { aoMexer, aoTocar }: Eventos): Mesa {
  const nomes = peca.querySelector<HTMLElement>(".medidores33");
  const botoes = peca.querySelector<HTMLElement>(".controles33");
  if (nomes === null || botoes === null) throw new Error("faltam os nomes da mesa");
  let hs: Vivo[] = [];
  let vs: Coluna[] = [];
  let sel: string | null = null;
  let geo = { yf: 0, yb: 0 };

  const medidor = (ctx: CanvasRenderingContext2D, v: Coluna, passo: number, topo: number, base: number, sinalCor: string, dt: number, s: number) => {
    const w = Math.min(44, passo - 14);
    const n = Math.max(1, v.pede.length);
    const h = (base - topo - (n - 1) * 3) / n;
    const x = v.x - w / 2;
    mola(v.luz, dt, 80, 9);
    v.luz.alvo = v.passa ? 1 : 0;
    v.pede.forEach((id, k) => {
      const nivel = hs.find((q) => q.id === id)?.nivel ?? 0;
      const y = base - (k + 1) * h - k * 3;
      const q: Ponto[] = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
      area(ctx, q, PAPEL);
      if (nivel > 0) area(ctx, nivel === 2 ? q : [[x, y], [v.x, y], [v.x, y + h], [x, y + h]], TINTA);
      else {
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, w, h);
        ctx.clip();
        ctx.strokeStyle = sinalCor;
        ctx.lineWidth = 1.2;
        for (let z = -h; z < w; z += 6) linha(ctx, x + z, y + h, x + z + h, y);
        ctx.restore();
      }
      traca(ctx, q, id === sel || nivel === 0 ? sinalCor : TINTA, id === sel ? 2.2 : 1.2);
    });
    if (v.pede.length === 0) {
      ctx.setLineDash([4, 4]);
      traca(ctx, [[x, topo], [x + w, topo], [x + w, base], [x, base]], TINTA, 1);
      ctx.setLineDash([]);
    }
    const acesa = v.luz.v > 0.5;
    ctx.beginPath();
    ctx.arc(v.x, topo - 13, 6 + Math.max(0, v.luz.v) * 1.5, 0, 6.3);
    ctx.fillStyle = acesa ? TINTA : PAPEL;
    ctx.fill();
    ctx.strokeStyle = TINTA;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    if (acesa)
      for (let k = 0; k < 8; k += 1) {
        const a = (k / 8) * Math.PI * 2 + (REDUZ ? 0 : s * 0.4);
        linha(ctx, v.x + Math.cos(a) * 10.5, topo - 13 + Math.sin(a) * 10.5, v.x + Math.cos(a) * 13, topo - 13 + Math.sin(a) * 13);
      }
  };

  tela(tecido(peca), sinal, (ctx, W, H, dt, s) => {
    if (hs.length === 0) return;
    const cereja = css("--sinal");
    const largo = W - FUNDO - 16;
    const yf = H - 58;
    const yb = yf - H * 0.34;
    const alto = yb - 12;
    const em = (u: number, v: number): Ponto => [4 + u * largo + v * FUNDO, yf - v * (yf - yb)];
    const desce = ([x, y]: Ponto): Ponto => [x, y + FRENTE];
    const [A, B, C, D] = [em(0, 0), em(1, 0), em(1, 1), em(0, 1)];
    geo = { yf, yb };
    ctx.lineJoin = "round";

    const tras: Ponto[] = [D, C, [C[0], C[1] - alto], [D[0], D[1] - alto]];
    const cima: Ponto[] = [[D[0], D[1] - alto], [C[0], C[1] - alto], [C[0] + 8, C[1] - alto - 8], [D[0] + 8, D[1] - alto - 8]];
    const lado: Ponto[] = [C, [C[0], C[1] - alto], [C[0] + 8, C[1] - alto - 8], [C[0] + 8, C[1] - 8]];
    for (const q of [tras, cima, lado]) {
      area(ctx, q, PAPEL);
      traca(ctx, q, TINTA, 1.5);
    }
    const passo = (C[0] - D[0]) / Math.max(1, vs.length);
    vs.forEach((v, i) => {
      v.x = D[0] + (i + 0.5) * passo;
      medidor(ctx, v, passo, yb - alto + 60, yb - 14, cereja, dt, s);
    });

    area(ctx, [A, B, C, D], PAPEL);
    area(ctx, [A, B, desce(B), desce(A)], TINTA);
    const canto: Ponto[] = [B, C, desce(C), desce(B)];
    area(ctx, canto, PAPEL);
    ctx.strokeStyle = PAPEL;
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.45;
    for (let x = A[0] + 6; x < B[0]; x += 6) linha(ctx, x, A[1] + 4, x, A[1] + FRENTE - 4);
    ctx.globalAlpha = 1;
    traca(ctx, [A, B, C, D], TINTA, 1.5);
    traca(ctx, canto, TINTA, 1.5);

    const n = hs.length;
    const meia = Math.min(14, (largo / n) * 0.3);
    hs.forEach((q, i) => {
      mola(q.m, dt, 110, 12);
      mola(q.g, dt, 90, 10);
      q.u = (i + 0.5) / n;
      if (q.id === sel) {
        const l = 0.44 / n;
        area(ctx, [em(q.u - l, 0.02), em(q.u + l, 0.02), em(q.u + l, 0.98), em(q.u - l, 0.98)], css("--linha"));
      }
      ctx.strokeStyle = TINTA;
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      linha(ctx, ...em(q.u, 0.1), ...em(q.u, 0.84));
      ctx.lineCap = "butt";
      ctx.lineWidth = 1;
      for (const t of [0, 1, 2]) {
        const [x, y] = em(q.u, casa(t));
        linha(ctx, x + 11, y, x + 18, y);
        linha(ctx, x - 18, y, x - 11, y);
      }
      if (q.nivel !== q.real) {
        const [x, y] = em(q.u, casa(q.g.v));
        ctx.setLineDash([3, 3]);
        traca(ctx, [[x - 13, y + 5], [x + 13, y + 5], [x + 17, y - 5], [x - 9, y - 5]], TINTA, 1.2);
        ctx.setLineDash([]);
      }
      const [x, y] = em(q.u, casa(q.m.v));
      const h = 13;
      const cor = q.nivel === 0 ? cereja : q.nivel === 2 ? TINTA : PAPEL;
      const [x0, x1] = [x - meia, x + meia - 4];
      const cara: Ponto[] = [[x0, y + 6 - h], [x1, y + 6 - h], [x1, y + 6], [x0, y + 6]];
      const topo: Ponto[] = [[x0, y + 6 - h], [x1, y + 6 - h], [x1 + 7, y - 5 - h], [x0 + 7, y - 5 - h]];
      const lateral: Ponto[] = [[x1, y + 6], [x1 + 7, y - 5], [x1 + 7, y - 5 - h], [x1, y + 6 - h]];
      for (const f of [lateral, cara, topo]) {
        area(ctx, f, cor);
        traca(ctx, f, cor === PAPEL ? TINTA : PAPEL, 1.2);
      }
      ctx.strokeStyle = cor === PAPEL ? TINTA : PAPEL;
      ctx.lineWidth = 1;
      for (let k = x0 + 4; k < x1 - 1; k += 4) linha(ctx, k, y + 8 - h, k, y + 4);
      ctx.lineWidth = 2;
      linha(ctx, x0 + 4, y + 0.5 - h, x1 + 3, y + 0.5 - h);
    });

    const dono = hs.find((q) => q.id === sel);
    if (dono !== undefined) {
      ctx.strokeStyle = cereja;
      ctx.lineWidth = 1.6;
      const [x, y] = em(dono.u, 0.92);
      vs.filter((v) => v.pede.includes(dono.id)).forEach((v, k) => {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.bezierCurveTo(x + 6, y - 22 - k * 2, v.x, yb + 22, v.x, yb - 13);
        ctx.stroke();
      });
    }
    vs.forEach((v, i) => {
      const el = nomes.children[i];
      if (el instanceof HTMLElement) Object.assign(el.style, { transform: `translate(${v.x - passo / 2}px, 0)`, width: `${passo}px`, height: `${yb}px`, paddingTop: `${yb - alto + 5}px` });
    });
    hs.forEach((q, i) => {
      const el = botoes.children[i];
      if (!(el instanceof HTMLElement)) return;
      const l = largo / n;
      Object.assign(el.style, { transform: `translate(${em(q.u, 0)[0] - l / 2 + 12}px, ${yb + 4}px)`, width: `${l}px`, height: `${H - yb - 4}px` });
      const nome = el.firstElementChild;
      if (nome instanceof HTMLElement) Object.assign(nome.style, { top: `${yf - yb + FRENTE}px`, transform: "translateX(-12px)" });
    });
  });

  const controleEm = (e: Event): { q: Vivo; el: HTMLElement } | null => {
    const el = e.target instanceof Element ? e.target.closest<HTMLElement>("[data-h]") : null;
    const q = hs.find((h) => h.id === el?.dataset.h);
    return el === null || q === undefined ? null : { q, el };
  };
  let arrasta: { id: string; el: HTMLElement; y: number; de: number; foi: boolean } | null = null;
  const nivelDe = (id: string): number => hs.find((h) => h.id === id)?.nivel ?? 0;
  botoes.addEventListener(
    "pointerdown",
    (e) => {
      const c = controleEm(e);
      if (c === null) return;
      arrasta = { id: c.q.id, el: c.el, y: e.clientY, de: c.q.nivel, foi: false };
      c.el.setPointerCapture(e.pointerId);
      c.el.focus({ preventScroll: true });
      aoTocar(c.q.id);
    },
    { signal: sinal },
  );
  botoes.addEventListener(
    "pointermove",
    (e) => {
      if (arrasta === null) return;
      if (Math.abs(e.clientY - arrasta.y) > 4) arrasta.foi = true;
      const nivel = limitar(arrasta.de + (arrasta.y - e.clientY) / ((geo.yf - geo.yb) * 0.3));
      if (arrasta.foi && nivel !== nivelDe(arrasta.id)) aoMexer(arrasta.id, nivel);
    },
    { signal: sinal },
  );
  botoes.addEventListener(
    "pointerup",
    (e) => {
      if (arrasta !== null && !arrasta.foi) {
        const v = (geo.yf - (e.clientY - arrasta.el.getBoundingClientRect().top + geo.yb + 4)) / (geo.yf - geo.yb);
        const nivel = limitar((v - 0.16) / 0.3);
        if (v > 0 && nivel !== nivelDe(arrasta.id)) aoMexer(arrasta.id, nivel);
      }
      arrasta = null;
    },
    { signal: sinal },
  );
  botoes.addEventListener("pointercancel", () => (arrasta = null), { signal: sinal });
  botoes.addEventListener(
    "keydown",
    (e) => {
      const c = controleEm(e);
      const passo = e.key === "ArrowUp" ? 1 : e.key === "ArrowDown" ? -1 : 0;
      if (c === null || passo === 0) return;
      e.preventDefault();
      const nivel = limitar(c.q.nivel + passo);
      if (nivel !== c.q.nivel) aoMexer(c.q.id, nivel);
    },
    { signal: sinal },
  );
  botoes.addEventListener(
    "focusin",
    (e) => {
      const c = controleEm(e);
      if (c !== null && arrasta === null) aoTocar(c.q.id);
    },
    { signal: sinal },
  );

  return {
    por: (controles, medidores, escolhido) => {
      hs = controles.map((c) => {
        const antes = hs.find((h) => h.id === c.id);
        const q: Vivo = { m: antes?.m ?? nova(0), g: antes?.g ?? nova(0), u: 0, ...c };
        q.m.alvo = c.nivel;
        q.g.alvo = c.real;
        return q;
      });
      vs = medidores.map((m) => ({ luz: vs.find((v) => v.id === m.id)?.luz ?? nova(0), x: 0, ...m }));
      sel = escolhido;
    },
  };
}
