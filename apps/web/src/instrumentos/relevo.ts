import { REDUZ, css, tela, mola, nova, TINTA, linha, ponto, area, tecido, type Mola } from "./base";
export interface DiaDoRelevo {
  v: number;
  min: boolean;
  ev: boolean;
  entra: boolean;
}

export interface Relevo {
  por: (lista: readonly DiaDoRelevo[], entrada: boolean) => void;
  focar: (i: number) => void;
  chao: () => number;
}

export const FOLGA_DO_RELEVO = 26;

export function relevo(peca: HTMLElement, sinal: AbortSignal): Relevo {
  let ds: (DiaDoRelevo & { h: Mola; sobe: number; t: number; espera: number })[] = [],
    foco = -1;
  const teto = nova(1),
    chao = nova(0),
    DX = FOLGA_DO_RELEVO,
    DY = -16;
  tela(tecido(peca), sinal, (ctx, W, H, dt, s) => {
    if (!ds.length) return;
    mola(teto, dt, 50, 10);
    mola(chao, dt, 50, 10);
    const papel = css("--papel"),
      cereja = css("--sinal"),
      azul = css("--eletrico"),
      w = (W - DX - 2) / ds.length,
      cima = 44,
      y = (v: number) => cima + ((teto.v - v) / Math.max(1, teto.v - chao.v)) * (H - cima - 6),
      z = y(0),
      n = 6;
    ds.forEach((d, i) => {
      if (d.espera > 0 && !REDUZ) d.espera -= dt;
      else mola(d.h, dt, 60, 9);
      d.sobe += ((i === foco ? 8 : 0) - d.sobe) * Math.min(1, dt * 10);
      d.t = y(d.h.v) - d.sobe;
    });
    ds.forEach((d, i) => {
      const x = 1 + i * w,
        x2 = x + w,
        neg = d.h.v < 0,
        cor = neg || d.min ? cereja : d.entra ? azul : TINTA,
        cheio = neg || d.min || d.ev,
        risco = cheio ? papel : TINTA,
        fundo = cheio ? cor : papel,
        a = neg ? z : d.t,
        b = neg ? d.t : z,
        prox = ds[i + 1]?.t ?? z;
      if (!neg) {
        area(
          ctx,
          [
            [x, a],
            [x2, a],
            [x2 + DX, a + DY],
            [x + DX, a + DY],
          ],
          fundo,
        );
        ctx.strokeStyle = risco;
        ctx.lineWidth = 1;
        ctx.globalAlpha = 0.5;
        for (let j = 0; j < n; j++) {
          const q = x + ((j + 0.5) / n) * w;
          linha(ctx, q, a, q + DX, a + DY);
        }
        ctx.globalAlpha = 1;
        ctx.strokeStyle = TINTA;
        ctx.lineWidth = 1.2;
        linha(ctx, x + DX, a + DY, x2 + DX, a + DY);
        if (Math.abs((ds[i - 1]?.t ?? 1e4) - d.t) > 0.6) linha(ctx, x, a, x + DX, a + DY);
      }
      if (neg) {
        const riscos = (ls: [number, number, number, number][]) => {
          ctx.strokeStyle = papel;
          ctx.lineWidth = 1;
          ctx.globalAlpha = 0.55;
          ls.forEach((l) => linha(ctx, ...l));
          ctx.globalAlpha = 1;
        };
        area(
          ctx,
          [
            [x, z],
            [x2 + 0.4, z],
            [x2 + DX + 0.4, z + DY],
            [x + DX, z + DY],
          ],
          fundo,
        );
        riscos(
          Array.from({ length: n }, (_, j) => {
            const q = x + ((j + 0.5) / n) * w;
            return [q, z, q + DX, z + DY];
          }),
        );
        ctx.strokeStyle = TINTA;
        ctx.lineWidth = 1.2;
        linha(ctx, x + DX, z + DY, x2 + DX, z + DY);
        if (prox < b - 0.6) {
          area(
            ctx,
            [
              [x2, z],
              [x2 + DX, z + DY],
              [x2 + DX, b + DY],
              [x2, b],
            ],
            fundo,
          );
          riscos([1, 2, 3, 4].map((j) => [x2 + (DX * j) / 5, z + (DY * j) / 5, x2 + (DX * j) / 5, b + (DY * j) / 5]));
          ctx.strokeStyle = TINTA;
          ctx.lineWidth = 1.2;
          linha(ctx, x2, b, x2 + DX, b + DY);
          linha(ctx, x2 + DX, z + DY, x2 + DX, b + DY);
        }
      }
      if (!neg && prox > a + 0.6) {
        area(
          ctx,
          [
            [x2, a],
            [x2 + DX, a + DY],
            [x2 + DX, b + DY],
            [x2, b],
          ],
          fundo,
        );
        ctx.strokeStyle = risco;
        ctx.lineWidth = 1;
        ctx.globalAlpha = 0.5;
        for (let j = 1; j < 5; j++) {
          const q = j / 5;
          linha(ctx, x2 + DX * q, a + DY * q, x2 + DX * q, b + DY * q);
        }
        ctx.globalAlpha = 1;
        ctx.strokeStyle = TINTA;
        ctx.lineWidth = 1.2;
        linha(ctx, x2, a, x2 + DX, a + DY);
        linha(ctx, x2 + DX, a + DY, x2 + DX, b + DY);
      }
      area(
        ctx,
        [
          [x, a],
          [x2 + 0.4, a],
          [x2 + 0.4, b],
          [x, b],
        ],
        fundo,
      );
      ctx.strokeStyle = risco;
      ctx.lineWidth = 1.1;
      ctx.globalAlpha = cheio ? 0.55 : 0.5;
      for (let j = 0; j < n; j++) {
        const q = x + ((j + 0.5) / n) * w;
        linha(ctx, q, a + 1, q, b);
      }
      ctx.globalAlpha = 1;
      ctx.strokeStyle = TINTA;
      ctx.lineWidth = 1.4;
      linha(ctx, x, d.t, x2, d.t);
      if (Math.abs((ds[i - 1]?.t ?? z) - d.t) > 0.6) linha(ctx, x, Math.min(d.t, ds[i - 1]?.t ?? z), x, Math.max(d.t, ds[i - 1]?.t ?? z));
    });
    ctx.strokeStyle = TINTA;
    ctx.lineWidth = 1.4;
    linha(ctx, 0, z, W - DX, z);
    ds.forEach((d, i) => {
      if (!d.ev) return;
      const x = 1 + (i + 0.5) * w + DX / 2,
        yy = Math.min(d.t, z) + DY / 2,
        h = 15 + (REDUZ ? 0 : Math.sin(s * 2 + i) * 1.6),
        c = d.entra ? azul : TINTA;
      ctx.strokeStyle = c;
      ctx.lineWidth = 1.4;
      linha(ctx, x, yy, x, yy - h);
      ponto(ctx, x, yy - h, 5, c);
    });
    ctx.strokeStyle = cereja;
    ctx.lineWidth = 2;
    const ya = Math.max(8, Math.min(ds[0]?.t ?? z, z) - 28);
    linha(ctx, 1, z, 1, ya);
    ponto(ctx, 8, ya, 8, cereja);
  });
  return {
    por: (lista, entrada) => {
      ds = lista.map((l, i) => {
        const h = entrada ? nova(0) : (ds[i]?.h ?? nova(0));
        h.alvo = l.v;
        return { sobe: 0, t: 0, ...l, h, espera: entrada ? 0.1 + i * 0.014 : 0 };
      });
      teto.alvo = Math.max(...lista.map((l) => l.v), 1);
      chao.alvo = Math.min(0, ...lista.map((l) => l.v));
      if (entrada) {
        teto.v = teto.alvo;
        chao.v = chao.alvo;
      }
    },
    focar: (i) => {
      foco = i;
    },
    chao: () => chao.v,
  };
}
