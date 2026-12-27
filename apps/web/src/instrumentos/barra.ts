import { FRACO, REDUZ, css, tela, mola, nova, TINTA, linha, mouseEm, area, tecido, traca, type Ponto } from "./base";
import { estrela } from "./estrela";
export interface Barra {
  girar: () => void;
  entrar: () => void;
  sair: () => void;
  chegar: () => void;
  pousar: (ry: number) => void;
  lugar: () => [number, number, number];
  estado: () => number[];
}

type Miniatura = (ctx: CanvasRenderingContext2D, F: string, L: string, t: number, papel: string) => void;

export function barra(raiz: HTMLElement, sinal: AbortSignal): Barra {
  const est = { giros: 0, ry: 0, vy: 0, entra: REDUZ ? 9 : 0, fora: false, pousou: false },
    mouse = mouseEm(raiz, sinal),
    marca = raiz.querySelector<HTMLElement>(".marca25") ?? raiz,
    botoes = [...raiz.querySelectorAll<HTMLElement>(".nav25 button")];
  let sob: HTMLElement | null = null;
  const itens = botoes.map((b) => ({ b, cheio: nova(0), pulo: nova(0), fase: 0 }));
  botoes.forEach((b) => {
    b.addEventListener(
      "pointerenter",
      () => {
        sob = b;
      },
      { signal: sinal },
    );
    b.addEventListener(
      "pointerleave",
      () => {
        if (sob === b) sob = null;
      },
      { signal: sinal },
    );
    b.addEventListener(
      "focus",
      () => {
        if (b.matches(":focus-visible")) sob = b;
      },
      { signal: sinal },
    );
    b.addEventListener(
      "blur",
      () => {
        sob = null;
      },
      { signal: sinal },
    );
  });
  const elipse = (ctx: CanvasRenderingContext2D, x: number, y: number, a: number, b: number) => {
    ctx.beginPath();
    ctx.ellipse(x, y, a, b, 0, 0, 6.3);
  };
  const MINI: Miniatura[] = [
    (ctx, F, L, t) => {
      const e: Ponto[] = [],
        d: Ponto[] = [];
      for (let i = 0; i <= 24; i++) {
        const y = -21 + i * 1.75,
          a = y * 0.15 + t * 1.6;
        e.push([Math.sin(a) * 11, y]);
        d.push([-Math.sin(a) * 11, y]);
      }
      area(ctx, [...e, ...d.slice().reverse()], F);
      ctx.strokeStyle = L;
      ctx.lineWidth = 1;
      for (let i = 1; i < 24; i += 2) linha(ctx, ...e[i]!, ...d[i]!);
      ctx.strokeStyle = TINTA;
      ctx.lineWidth = 1.6;
      [e, d].forEach((q) => {
        ctx.beginPath();
        q.forEach(([x, y]) => ctx.lineTo(x, y));
        ctx.stroke();
      });
    },
    (ctx, F, L, t, papel) => {
      const q: Ponto[] = [];
      const dente: Ponto[] = [
        [-0.2, 15],
        [-0.12, 20],
        [0.12, 20],
        [0.2, 15],
      ];
      for (let i = 0; i < 10; i++)
        dente.forEach(([o, r]) => {
          const a = (i / 10) * Math.PI * 2 + o + t * 0.8;
          q.push([Math.cos(a) * r, Math.sin(a) * r]);
        });
      const g = q.map(([x, y]): Ponto => [x + 3, y + 2]);
      ctx.strokeStyle = TINTA;
      ctx.lineWidth = 1.2;
      area(ctx, g, F);
      ctx.stroke();
      area(ctx, q, F);
      ctx.strokeStyle = F === TINTA ? papel : TINTA;
      ctx.stroke();
      ctx.strokeStyle = L;
      ctx.lineWidth = 0.9;
      for (let i = 0; i < 30; i++) {
        const a = (i / 30) * Math.PI * 2 + t * 0.8;
        linha(ctx, Math.cos(a) * 8, Math.sin(a) * 8, Math.cos(a) * 13, Math.sin(a) * 13);
      }
      elipse(ctx, 0, 0, 6, 6);
      ctx.fillStyle = papel;
      ctx.fill();
      ctx.strokeStyle = TINTA;
      ctx.stroke();
    },
    (ctx, F, L, t, papel) => {
      const r = (y: number) => (y < -13 ? 4.5 : y < -2 ? 4.5 + (6.5 * (1 - Math.cos(((y + 13) / 11) * Math.PI))) / 2 : 11),
        e: Ponto[] = [];
      for (let y = -21; y <= 20; y += 1) e.push([r(y), y]);
      area(
        ctx,
        [
          ...e,
          [8, 22],
          [-8, 22],
          ...e
            .slice()
            .reverse()
            .map(([x, y]): Ponto => [-x, y]),
        ],
        F,
      );
      ctx.strokeStyle = L;
      ctx.lineWidth = 0.9;
      [-0.75, -0.4, 0, 0.4, 0.75].forEach((k) => {
        ctx.beginPath();
        e.forEach(([x, y]) => ctx.lineTo(x * k, y));
        ctx.stroke();
      });
      ctx.beginPath();
      for (let x = -10; x <= 10; x++) {
        const y = 4 + Math.sin(x * 0.35 + t * 4) * 1.6;
        ctx.lineTo(x, y);
      }
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.strokeStyle = TINTA;
      ctx.lineWidth = 1.5;
      [1, -1].forEach((k) => {
        ctx.beginPath();
        e.forEach(([x, y]) => ctx.lineTo(x * k, y));
        ctx.lineTo(8 * k, 22);
        ctx.lineTo(0, 22);
        ctx.stroke();
      });
      elipse(ctx, 0, -21, 5.5, 1.8);
      ctx.fillStyle = papel;
      ctx.fill();
      ctx.stroke();
    },
    (ctx, F, L, t) => {
      [0, 1, 2, 3].forEach((i) => {
        const y = 13 - i * 9 - Math.max(0, Math.sin(t * 3 - i * 0.7)) * (t ? 2.5 : 0),
          x = [0, 2, -1, 1][i] ?? 0,
          R = 15;
        ctx.beginPath();
        ctx.moveTo(x - R, y);
        ctx.lineTo(x - R, y + 6);
        ctx.ellipse(x, y + 6, R, 4, 0, Math.PI, 0, true);
        ctx.lineTo(x + R, y);
        ctx.closePath();
        ctx.fillStyle = F;
        ctx.fill();
        ctx.strokeStyle = L;
        ctx.lineWidth = 0.9;
        for (let j = 1; j < 12; j++) {
          const a = (j / 12) * Math.PI;
          linha(ctx, x + Math.cos(a) * R, y + Math.sin(a) * 4 + 1, x + Math.cos(a) * R, y + Math.sin(a) * 4 + 5);
        }
        ctx.strokeStyle = TINTA;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(x - R, y);
        ctx.lineTo(x - R, y + 6);
        ctx.ellipse(x, y + 6, R, 4, 0, Math.PI, 0, true);
        ctx.lineTo(x + R, y);
        ctx.stroke();
        elipse(ctx, x, y, R, 4);
        ctx.fillStyle = F;
        ctx.fill();
        ctx.strokeStyle = L;
        ctx.stroke();
      });
    },
    (ctx, F, L, t) => {
      [0, 1, 2].forEach((i) => {
        const x = -21 + i * 6,
          y = 17 - i * 15,
          topo: Ponto[] = [
            [x, y],
            [x + 23, y],
            [x + 30, y - 10],
            [x + 7, y - 10],
          ],
          frente: Ponto[] = [
            [x, y],
            [x + 23, y],
            [x + 23, y + 5],
            [x, y + 5],
          ],
          lado: Ponto[] = [
            [x + 23, y],
            [x + 30, y - 10],
            [x + 30, y - 5],
            [x + 23, y + 5],
          ];
        [frente, lado, topo].forEach((q) => {
          area(ctx, q, F);
          traca(ctx, q, F === TINTA ? L : TINTA, 1.1);
        });
        ctx.strokeStyle = L;
        ctx.lineWidth = 0.9;
        for (let k = 1; k < 6; k++) linha(ctx, x + k * 4, y + 1, x + k * 4, y + 4);
      });
      const v = (t * 0.7) % 3,
        i = Math.floor(v),
        r = Math.min(1, (v - i) * 1.6),
        de = [i * 6 - 6, 12 - i * 15],
        ate = i === 2 ? [-6, 12] : [(i + 1) * 6 - 6, 12 - (i + 1) * 15],
        x = (de[0] ?? 0) + ((ate[0] ?? 0) - (de[0] ?? 0)) * r,
        y = (de[1] ?? 0) + ((ate[1] ?? 0) - (de[1] ?? 0)) * r - Math.sin(r * Math.PI) * 7 - 4;
      elipse(ctx, x, y, 3.4, 3.4);
      ctx.fillStyle = F === TINTA ? L : TINTA;
      ctx.fill();
      ctx.strokeStyle = F;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    },
  ];
  tela(tecido(raiz), sinal, (ctx, W, H, dt, s) => {
    const papel = css("--papel"),
      b0 = raiz.getBoundingClientRect(),
      caixa = (el: HTMLElement) => {
        const b = el.getBoundingClientRect();
        return { x: b.left - b0.left, y: b.top - b0.top, w: b.width, h: b.height };
      };
    est.entra += dt;
    ctx.lineJoin = "round";
    const m = caixa(marca),
      cx = m.x + m.w / 2,
      cy = m.y + m.h / 2 - 3,
      alvo = est.giros * Math.PI * 2 + (REDUZ ? 0.3 : Math.max(-0.4, Math.min(0.4, Math.sin(s * 0.55) * 0.34 + (mouse.dentro ? ((mouse.x - cx) / W) * 0.5 : 0))));
    if (REDUZ) est.ry = alvo;
    else {
      est.vy += ((alvo - est.ry) * 40 - est.vy * 9) * dt;
      est.ry += est.vy * dt;
    }
    const abre = Math.min(1, est.entra / 0.9);
    if (!est.fora) estrela(ctx, cx, cy, 27 * (est.pousou ? 1 : 1 - (1 - abre) ** 3), est.ry, papel);
    const ativo = botoes.find((b) => b.classList.contains("ativa")) ?? botoes[0];
    itens.forEach((i, k) => {
      const on = i.b === ativo,
        r = caixa(i.b),
        z = 0.92;
      i.cheio.alvo = on ? 1 : 0;
      mola(i.cheio, dt, 60, 13);
      i.pulo.alvo = !on && sob === i.b ? 1 : 0;
      mola(i.pulo, dt, 160, 12);
      if (!REDUZ && (on || sob === i.b)) i.fase += dt;
      const f = Math.max(0, Math.min(1, i.cheio.v)),
        e = Math.max(0.01, Math.min(1, est.entra / 0.5 - k * 0.15)) * z * (1 + i.pulo.v * 0.12);
      ctx.save();
      ctx.translate(r.x + r.w / 2, r.y + 36);
      ctx.scale(e, e);
      MINI[k]?.(ctx, papel, FRACO, i.fase, papel);
      ctx.beginPath();
      ctx.rect(-30, 26 - 52 * f, 60, 52 * f);
      ctx.clip();
      MINI[k]?.(ctx, TINTA, papel, i.fase, papel);
      ctx.restore();
    });
  });
  return {
    girar: () => {
      est.giros += 1;
    },
    entrar: () => {
      est.entra = 0;
      est.giros += 1;
      est.pousou = false;
    },
    sair: () => {
      est.fora = true;
    },
    chegar: () => {
      est.entra = 0;
      est.pousou = true;
    },
    pousar: (ry) => {
      est.fora = false;
      est.ry = ry;
      est.vy = 0;
      est.giros = 0;
    },
    lugar: () => {
      const b = marca.getBoundingClientRect();
      return [b.x + b.width / 2, b.y + b.height / 2 - 3, 27];
    },
    estado: () => itens.map((i) => +i.cheio.v.toFixed(2)),
  };
}
