import { PAPEL, REDUZ, TINTA, area, linha, mola, nova, tecido, tela, traca, type Mola, type Ponto } from "./base";

export interface Fichario {
  por: (total: number, indice: number, contas: readonly number[], aberta: number) => void;
  mandar: (bandeja: number, fim: () => void) => boolean;
}

interface Eventos {
  aoFolhear: (passos: number) => void;
  aoSoltar: (bandeja: number) => void;
}

interface Solta {
  x: number;
  y: number;
  dx: number;
  dy: number;
  anda: boolean;
}

interface Voo {
  t: number;
  x: number;
  y: number;
  bx: number;
  by: number;
  fim: () => void;
}

interface Area {
  x: number;
  y: number;
  w: number;
  h: number;
}

const INCLINA = 0.6;
const VOLTA = Math.PI * 2;
const angulo = (d: number): number => (d >= 0 ? d * 0.115 : Math.max(-2.25, d * 2.05 + Math.min(0, d + 1) * 0.06));

export function fichario(peca: HTMLElement, sinal: AbortSignal, { aoFolhear, aoSoltar }: Eventos): Fichario {
  const ficha = peca.querySelector<HTMLElement>(".ficha33");
  const caixa = peca.querySelector<HTMLElement>(".bandejas33");
  if (ficha === null || caixa === null) throw new Error("falta a ficha do fichário");
  const botoes = [...caixa.children].filter((x): x is HTMLElement => x instanceof HTMLElement);
  const pilhas = botoes.map((el): { el: HTMLElement; q: Mola; sobe: Mola } => ({ el, q: nova(0), sobe: nova(0) }));
  const pos = nova(0);
  let n = 0;
  let geo = { x0: 0, w: 0, alt: 0, eixo: 0 };
  const areas: Area[] = [];
  let solta: Solta | null = null;
  let voo: Voo | null = null;
  let alvo = -1;
  let ativa = 0;

  const riscos = (ctx: CanvasRenderingContext2D, cor: string, forca: number, desenhar: () => void) => {
    ctx.strokeStyle = cor;
    ctx.lineWidth = 1;
    ctx.globalAlpha = forca;
    desenhar();
    ctx.globalAlpha = 1;
  };

  const suporte = (ctx: CanvasRenderingContext2D, x0: number, w: number, eixo: number, H: number) => {
    const base: Ponto[] = [[x0 - 26, H - 40], [x0 + w + 26, H - 40], [x0 + w + 44, H - 58], [x0 - 8, H - 58]];
    area(ctx, base, PAPEL);
    traca(ctx, base, TINTA);
    area(ctx, [[x0 - 26, H - 40], [x0 + w + 26, H - 40], [x0 + w + 26, H - 20], [x0 - 26, H - 20]], TINTA);
    riscos(ctx, PAPEL, 0.5, () => {
      for (let x = x0 - 20; x < x0 + w + 24; x += 7) linha(ctx, x, H - 37, x, H - 23);
    });
    const lado: Ponto[] = [[x0 + w + 26, H - 40], [x0 + w + 44, H - 58], [x0 + w + 44, H - 38], [x0 + w + 26, H - 20]];
    area(ctx, lado, PAPEL);
    traca(ctx, lado, TINTA);
    for (const x of [x0 - 17, x0 + w + 17]) {
      const perna: Ponto[] = [[x - 5, eixo], [x + 5, eixo], [x + 16, H - 49], [x - 16, H - 49]];
      area(ctx, perna, PAPEL);
      traca(ctx, perna, TINTA);
      riscos(ctx, TINTA, 0.4, () => {
        for (let y = eixo + 52; y < H - 53; y += 6) {
          const m = 3 + (11 * (y - eixo)) / (H - 49 - eixo);
          linha(ctx, x - m, y, x + m, y);
        }
      });
    }
  };

  const cartao = (ctx: CanvasRenderingContext2D, i: number, topo: number, w: number, cx: number, eixo: number, L: number) => {
    const d = i - pos.v;
    const a = angulo(d);
    const k = Math.cos(a - INCLINA);
    const y = eixo - L * k;
    const m = (w * (1 - Math.max(0, d) * 0.012)) / 2;
    const aba = (((i * 61) % 5) / 5) * (w - 110) + 14;
    const cara: Ponto[] = [[cx - m, eixo], [cx + m, eixo], [cx + m, y], [cx - m, y]];
    area(ctx, cara, PAPEL);
    if (k > 0) {
      const orelha: Ponto[] = [[cx - m + aba, y], [cx - m + aba + 6, y - 13], [cx - m + aba + 70, y - 13], [cx - m + aba + 76, y]];
      area(ctx, orelha, i === topo ? TINTA : PAPEL);
      traca(ctx, orelha, TINTA, 1.2, i === topo);
    }
    traca(ctx, cara, TINTA);
    if (d <= 0.001 && a < INCLINA - Math.PI / 2)
      riscos(ctx, TINTA, 0.28, () => {
        for (let q = eixo + 10; q < y - 6; q += 7) linha(ctx, cx - m + 8, q, cx + m - 8, q);
      });
  };

  const rodas = (ctx: CanvasRenderingContext2D, x0: number, w: number, eixo: number, giro: number) => {
    ctx.strokeStyle = TINTA;
    ctx.lineWidth = 2;
    for (let k = 0; k < 9; k += 1) {
      ctx.beginPath();
      ctx.ellipse(x0 + (w * (k + 0.5)) / 9, eixo, 4, 11, 0, 0, VOLTA);
      ctx.stroke();
    }
    for (const [x, l] of [[x0 - 17, -1], [x0 + w + 17, 1]] as const) {
      const de = Math.min(x, x + l * 9);
      ctx.lineWidth = 1.4;
      ctx.fillStyle = TINTA;
      ctx.beginPath();
      ctx.ellipse(x + l * 9, eixo, 11, 46, 0, 0, VOLTA);
      ctx.fill();
      ctx.fillRect(de, eixo - 46, 9, 92);
      riscos(ctx, PAPEL, 0.6, () => {
        for (let k = 0; k < 22; k += 1) {
          const a = giro + (k / 22) * VOLTA;
          if (Math.cos(a) > 0) linha(ctx, de, eixo + Math.sin(a) * 46, de + 9, eixo + Math.sin(a) * 46);
        }
      });
      ctx.fillStyle = PAPEL;
      ctx.strokeStyle = TINTA;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(x, eixo, 11, 46, 0, 0, VOLTA);
      ctx.fill();
      ctx.stroke();
      for (let k = 0; k < 6; k += 1) {
        const a = giro + (k / 6) * VOLTA;
        linha(ctx, x, eixo, x + Math.cos(a) * 9, eixo + Math.sin(a) * 40);
      }
    }
  };

  const bandeja = (ctx: CanvasRenderingContext2D, i: number, bx: number, bw: number, vao: number, dt: number) => {
    const b = pilhas[i];
    if (b === undefined) return;
    mola(b.q, dt, 60, 9);
    mola(b.sobe, dt, 120, 10);
    b.sobe.alvo = alvo === i ? 1 : 0;
    const y = 30 + i * vao + vao * 0.42;
    const g = 26;
    const h = 20;
    const cheio = alvo === i || ativa === i + 1;
    const pilha = Math.min(vao * 0.4 - 6, Math.sqrt(Math.max(0, b.q.v)) * 4);
    const dy = -b.sobe.v * 4;
    const x1 = bx + bw - 12;
    const fundo: Ponto[] = [[bx, y], [x1, y], [x1 + 22, y - g], [bx + 22, y - g]];
    area(ctx, fundo, PAPEL);
    traca(ctx, fundo, TINTA, 1.3);
    if (pilha > 0.5) {
      const xf = x1 - 12;
      const frente: Ponto[] = [[bx + 8, y - 4], [xf, y - 4], [xf, y - 4 - pilha], [bx + 8, y - 4 - pilha]];
      const lado: Ponto[] = [[xf, y - 4], [xf + 16, y - 22], [xf + 16, y - 22 - pilha], [xf, y - 4 - pilha]];
      const topo: Ponto[] = [[bx + 8, y - 4 - pilha], [xf, y - 4 - pilha], [xf + 16, y - 22 - pilha], [bx + 24, y - 22 - pilha]];
      for (const q of [frente, lado, topo]) {
        area(ctx, q, PAPEL);
        traca(ctx, q, TINTA, 1.2);
      }
      riscos(ctx, TINTA, 0.5, () => {
        for (let k = 3; k < pilha; k += 3) {
          linha(ctx, bx + 8, y - 4 - k, xf, y - 4 - k);
          linha(ctx, xf, y - 4 - k, xf + 16, y - 22 - k);
        }
      });
    }
    const lateral: Ponto[] = [[x1, y + dy], [x1 + 22, y - g + dy], [x1 + 22, y + h - g], [x1, y + h]];
    const cara: Ponto[] = [[bx, y + dy], [x1, y + dy], [x1, y + h], [bx, y + h]];
    area(ctx, lateral, PAPEL);
    traca(ctx, lateral, TINTA);
    area(ctx, cara, cheio ? TINTA : PAPEL);
    traca(ctx, cara, TINTA, 1.5);
    riscos(ctx, cheio ? PAPEL : TINTA, 0.45, () => {
      for (let x = bx + 6; x < x1 - 2; x += 6) linha(ctx, x, y + 4, x, y + h - 4);
    });
    const r = { x: bx, y: y - vao * 0.42, w: bw + 10, h: vao * 0.42 + h + 24 };
    areas[i] = r;
    const t = `translate(${r.x}px, ${r.y}px)`;
    if (b.el.style.transform !== t || b.el.style.width !== `${r.w}px`) Object.assign(b.el.style, { transform: t, width: `${r.w}px`, height: `${r.h}px` });
  };

  const poeFicha = (topo: number, dt: number) => {
    const { x0, w, alt, eixo } = geo;
    Object.assign(ficha.style, { width: `${w}px`, height: `${alt}px` });
    if (voo !== null) {
      voo.t = REDUZ ? 1 : Math.min(1, voo.t + dt / 0.42);
      const e = 1 - (1 - voo.t) ** 3;
      ficha.style.transform = `translate(${voo.x + (voo.bx - voo.x) * e}px, ${voo.y + (voo.by - voo.y) * e}px) scale(${1 - e * 0.78})`;
      ficha.style.opacity = String(1 - Math.max(0, e - 0.7) / 0.3);
      if (voo.t < 1) return;
      const { fim } = voo;
      voo = null;
      solta = null;
      ficha.classList.remove("solta");
      ficha.style.opacity = "";
      fim();
      return;
    }
    if (solta?.anda === true) {
      ficha.style.transform = `translate(${x0 + solta.dx}px, ${eixo - alt + solta.dy}px) rotate(${solta.dx * 0.012}deg)`;
      return;
    }
    const k = Math.cos(angulo(topo - pos.v) - INCLINA) / Math.cos(INCLINA);
    ficha.style.transform = `translate(${x0}px, ${eixo - alt}px) scaleY(${Math.max(0, k).toFixed(3)})`;
    ficha.style.visibility = k < 0.12 ? "hidden" : "visible";
  };

  tela(tecido(peca), sinal, (ctx, W, H, dt, s) => {
    const lado = Math.min(250, W * 0.29);
    const w = Math.min(430, W - lado - 96);
    const L = Math.min(360, H * 0.66);
    const x0 = 40;
    const cx = x0 + w / 2;
    const eixo = H * 0.72;
    ctx.lineJoin = "round";
    mola(pos, dt, 70, 13);
    geo = { x0, w, alt: L * Math.cos(INCLINA), eixo };
    suporte(ctx, x0, w, eixo, H);
    const p = pos.v;
    const meio = Math.ceil(p - 0.001);
    const topo = Math.max(0, Math.min(n - 1, Math.round(p)));
    for (let i = Math.min(n - 1, Math.ceil(p) + 9); i >= meio; i -= 1) if (solta === null || i !== topo) cartao(ctx, i, topo, w, cx, eixo, L);
    for (let i = Math.max(0, Math.floor(p) - 5); i < Math.min(n, meio); i += 1) cartao(ctx, i, topo, w, cx, eixo, L);
    if (n === 0) {
      ctx.setLineDash([5, 5]);
      traca(ctx, [[x0, eixo], [x0 + w, eixo], [x0 + w, eixo - geo.alt], [x0, eixo - geo.alt]], TINTA);
      ctx.setLineDash([]);
    }
    rodas(ctx, x0, w, eixo, p * 0.9 + (REDUZ ? 0 : Math.sin(s * 0.7) * 0.06));
    pilhas.forEach((_, i) => bandeja(ctx, i, W - lado + 4, lado - 34, (H - 44) / pilhas.length, dt));
    poeFicha(topo, dt);
  });

  let acumulo = 0;
  peca.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      acumulo += Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      const passos = Math.trunc(acumulo / 40);
      if (passos === 0) return;
      acumulo -= passos * 40;
      aoFolhear(passos);
    },
    { signal: sinal, passive: false },
  );
  ficha.addEventListener(
    "pointerdown",
    (e) => {
      if (voo !== null || e.button !== 0 || (e.target instanceof Element && e.target.closest("button, a") !== null)) return;
      solta = { x: e.clientX, y: e.clientY, dx: 0, dy: 0, anda: false };
      ficha.setPointerCapture(e.pointerId);
    },
    { signal: sinal },
  );
  ficha.addEventListener(
    "pointermove",
    (e) => {
      if (solta === null || voo !== null) return;
      solta.dx = e.clientX - solta.x;
      solta.dy = e.clientY - solta.y;
      if (!solta.anda && Math.hypot(solta.dx, solta.dy) > 6) {
        solta.anda = true;
        ficha.classList.add("solta");
      }
      const b = peca.getBoundingClientRect();
      const [x, y] = [e.clientX - b.left, e.clientY - b.top];
      alvo = solta.anda ? areas.findIndex((r) => x > r.x - 20 && y > r.y && y < r.y + r.h) : -1;
    },
    { signal: sinal },
  );
  const largar = (vale: boolean) => {
    if (solta === null || voo !== null) return;
    const [i, andou] = [alvo, solta.anda];
    alvo = -1;
    if (vale && andou && i >= 0) aoSoltar(i + 1);
    if (voo !== null) return;
    solta = null;
    ficha.classList.remove("solta");
  };
  ficha.addEventListener("pointerup", () => largar(true), { signal: sinal });
  ficha.addEventListener("pointercancel", () => largar(false), { signal: sinal });

  return {
    por: (total, indice, contas, aberta) => {
      n = total;
      pos.alvo = indice;
      if (Math.abs(pos.v - indice) > 12) pos.v = indice - Math.sign(indice - pos.v) * 6;
      ativa = aberta;
      pilhas.forEach((p, i) => {
        p.q.alvo = contas[i] ?? 0;
      });
    },
    mandar: (i, fim) => {
      const r = areas[i - 1];
      if (voo !== null || r === undefined || n === 0) return false;
      const x = geo.x0 + (solta?.dx ?? 0);
      const y = geo.eixo - geo.alt + (solta?.dy ?? 0);
      solta ??= { x: 0, y: 0, dx: 0, dy: 0, anda: true };
      ficha.classList.add("solta");
      ficha.style.visibility = "visible";
      voo = { t: 0, x, y, bx: r.x + r.w / 2 - geo.w / 2, by: r.y + r.h * 0.3 - geo.alt * 0.8, fim };
      return true;
    },
  };
}
