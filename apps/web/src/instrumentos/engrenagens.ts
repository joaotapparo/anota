import { REDUZ, css, tela, mola, nova, TINTA, linha, mouseEm, area, chamada, espalha, rotulos, poeRot, tecido, noBotao, type Mola, type Marcado, type Ponto, type Rotulo } from "./base";
export interface Engrenagem extends Rotulo {
  id: string;
  abertas: number;
  frac: number;
  atraso: boolean;
  ativa: boolean;
}

type Viva = Marcado<Engrenagem> & { N: number; r: Mola; x: number; px: number; a: number; c: string; cy: number; ps: Ponto[] };

export interface Engrenagens {
  por: (lista: readonly Engrenagem[], entrada: boolean) => void;
  pulso: () => void;
  estado: () => [string, number, number][];
}

export function engrenagens(peca: HTMLElement, sinal: AbortSignal, { aoEscolher }: { aoEscolher: (id: string) => void }): Engrenagens {
  let gs: Viva[] = [],
    giro = 0,
    impulso = 0;
  const mouse = mouseEm(peca, sinal),
    xs = [84, 104] as const;
  const sob = () => gs.find((g) => g.px > 0 && Math.hypot(mouse.x - g.px, mouse.y - g.y) < g.r.v + 6);
  peca.addEventListener(
    "click",
    (e) => {
      if (noBotao(e)) return;
      const g = sob();
      if (g) {
        impulso = 3;
        aoEscolher(g.id);
      }
    },
    { signal: sinal },
  );
  tela(tecido(peca), sinal, (ctx, W, H, dt) => {
    if (!gs.length) return;
    const g0 = sob();
    peca.style.cursor = g0 ? "pointer" : "";
    impulso *= Math.exp(-dt * 1.8);
    giro += REDUZ ? 0 : dt * ((mouse.dentro ? 0.5 : 0.22) + impulso);
    const alt = (k: number) => {
      let y = 0;
      gs.forEach((g, i) => {
        const r = g.N * k;
        if (!i) {
          y = r;
          return;
        }
        const d = r + gs[i - 1]!.N * k;
        y += Math.sqrt(Math.max(1, d * d - 400));
      });
      return y + gs[gs.length - 1]!.N * k;
    };
    const folga = 14;
    let lo = 0.5,
      hi = Math.min(...gs.map((g) => 80 / (g.N + 1.8)));
    if (alt(hi) > H - folga * 2)
      for (let i = 0; i < 22; i++) {
        const m = (lo + hi) / 2;
        if (alt(m) > H - folga * 2) hi = m;
        else lo = m;
      }
    const k = hi;
    gs.forEach((g) => {
      g.r.alvo = g.N * k;
      mola(g.r, dt, 60, 10);
    });
    let total = 0;
    gs.forEach((g, i) => {
      g.x = gs.length === 1 ? 94 : xs[i % 2 === 0 ? 0 : 1];
      if (!i) g.y = g.r.v;
      else {
        const a = gs[i - 1]!,
          d = a.r.v + g.r.v,
          dx = g.x - a.x;
        g.y = a.y + Math.sqrt(Math.max(1, d * d - dx * dx));
      }
      total = g.y + g.r.v;
    });
    const sobe = (H - total) / 2,
      papel = css("--papel"),
      cereja = css("--sinal"),
      algum = gs.some((g) => g.ativa);
    gs.forEach((g, i) => {
      g.y += sobe;
      if (!i) g.a = giro;
      else {
        const a = gs[i - 1]!,
          f = Math.atan2(g.y - a.y, g.x - a.x);
        g.a = f + Math.PI + ((f - a.a) * a.N) / g.N - Math.PI / g.N;
      }
    });
    const cheia = (g: Viva) => !algum || g.ativa,
      EX = 15,
      EY = 8,
      FX = 0.9,
      m = k * 2;
    gs.forEach((g) => {
      g.px = 6 + g.x * FX;
      g.c = g.atraso ? cereja : TINTA;
      const r = Math.max(1, g.r.v),
        ext = Math.max(1, r + m * 0.82),
        int = Math.max(0.5, r - m * 0.95),
        p = (Math.PI * 2) / g.N;
      g.ps = [];
      for (let q = 0; q < g.N; q++)
        for (const [raio, d] of [
          [int, -0.5],
          [int, -0.3],
          [ext, -0.15],
          [ext, 0],
          [ext, 0.15],
          [int, 0.3],
        ] satisfies Ponto[]) {
          const a = g.a + (q + d) * p;
          g.ps.push([g.px + Math.cos(a) * raio * FX, g.y + Math.sin(a) * raio]);
        }
    });
    gs.forEach((g) => {
      const on = cheia(g);
      ctx.lineWidth = 1;
      g.ps.forEach((a, i) => {
        const b = g.ps[(i + 1) % g.ps.length]!;
        if ((b[1] - a[1]) * EX - (b[0] - a[0]) * EY <= 0) return;
        area(ctx, [a, b, [b[0] + EX, b[1] + EY], [a[0] + EX, a[1] + EY]], on ? g.c : papel);
        ctx.strokeStyle = on ? papel : g.c;
        ctx.globalAlpha = on ? 0.75 : 0.8;
        linha(ctx, a[0], a[1], a[0] + EX, a[1] + EY);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = on ? papel : g.c;
        linha(ctx, a[0] + EX, a[1] + EY, b[0] + EX, b[1] + EY);
      });
    });
    gs.forEach((g) => {
      const r = Math.max(1, g.r.v),
        on = cheia(g),
        risco = on ? papel : g.c,
        miolo = r * 0.42,
        ini = r * 0.52,
        fim = Math.max(ini, r - m * 1.6),
        nT = 60,
        el = (x: number, y: number, q: number) => {
          ctx.beginPath();
          ctx.ellipse(x, y, q * FX, q, 0, 0, 6.3);
        };
      area(ctx, g.ps, on ? g.c : papel);
      ctx.strokeStyle = risco;
      ctx.lineWidth = 1.3;
      ctx.lineJoin = "round";
      ctx.stroke();
      for (let j = 0; j < nT; j++) {
        const a = g.a + (j / nT) * Math.PI * 2,
          feito = j / nT < g.frac;
        ctx.globalAlpha = feito ? 1 : 0.4;
        ctx.lineWidth = feito ? 2.2 : 1;
        linha(ctx, g.px + Math.cos(a) * ini * FX, g.y + Math.sin(a) * ini, g.px + Math.cos(a) * fim * FX, g.y + Math.sin(a) * fim);
      }
      ctx.globalAlpha = 0.8;
      ctx.lineWidth = 1;
      el(g.px, g.y, fim + 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      const hx = -9,
        hy = -5;
      for (let j = 0; j <= 10; j++) {
        el(g.px + (hx * j) / 10, g.y + (hy * j) / 10, miolo);
        ctx.fillStyle = on ? g.c : papel;
        ctx.fill();
        if (!j) {
          ctx.strokeStyle = risco;
          ctx.lineWidth = 1.3;
          ctx.stroke();
        }
      }
      ctx.strokeStyle = risco;
      ctx.lineWidth = 1;
      ctx.globalAlpha = 0.7;
      for (let j = 0; j < 30; j++) {
        const a = g.a + (j / 30) * Math.PI * 2,
          x = Math.cos(a),
          y = Math.sin(a);
        if (x * hx + y * hy > 0) continue;
        linha(ctx, g.px + x * miolo * FX, g.y + y * miolo, g.px + hx + x * miolo * FX, g.y + hy + y * miolo);
      }
      ctx.globalAlpha = 1;
      el(g.px + hx, g.y + hy, miolo);
      ctx.fillStyle = papel;
      ctx.fill();
      ctx.strokeStyle = g.c;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = g.atraso ? css("--sinal-texto") : TINTA;
      ctx.font = `500 ${Math.round(Math.max(13, r * 0.42))}px Geist, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(g.abertas), g.px + hx, g.y + hy + 1);
      ctx.textAlign = "left";
    });
    gs.forEach((g) => {
      g.cy = g.y;
    });
    espalha(gs.slice(), 42, 18, H - 18);
    gs.forEach((g) => {
      poeRot(g);
      chamada(ctx, g.px + (g.r.v + m) * FX + EX * 0.7 + 4, g.cy, 190, 200, g.ry);
    });
  });
  return {
    por: (lista, entrada) => {
      gs = lista.map((l) => {
        const a = gs.find((g) => g.id === l.id),
          r = a && !entrada ? a.r : nova(0);
        return { ...l, y: 0, ry: 0, el: null, x: 0, px: 0, a: 0, c: TINTA, cy: 0, ps: [], N: 9 + Math.min(12, l.abertas) * 3, r };
      });
      rotulos(peca, gs);
      if (entrada) impulso = 4;
    },
    pulso: () => {
      impulso = 7;
    },
    estado: () => gs.map((g): [string, number, number] => [g.id, g.abertas, g.N]),
  };
}
