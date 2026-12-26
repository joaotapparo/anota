import { FRACO, PAPEL, REDUZ, css, tela, mola, nova, TINTA, APOIO, linha, mouseEm, area, tecido, type Mola, type Ponto } from "./base";
export type TipoDeDia = "hoje" | "entra" | "vem" | "saiu" | "nada";

export interface DiaDaRoda {
  dia: number;
  data: string;
  v: number;
  tipo: TipoDeDia;
  rot: string;
  fala: string;
}

export interface Roda {
  por: (lista: readonly DiaDaRoda[], hoje: number, entrada: boolean) => void;
  ir: (i: number) => void;
  girar: (i: number) => void;
  empurra: () => void;
  estado: () => { n: number; foco: number; cheias: number };
}

export function roda(peca: HTMLElement, sinal: AbortSignal, { aoParar }: { aoParar: (d: DiaDaRoda) => void }): Roda {
  let ds: (DiaDaRoda & { h: Mola })[] = [],
    pos = 0,
    alvo = 0,
    v = 0,
    ultimo: number | null = null,
    arrasto: { y: number; alvo: number; andou: number } | null = null,
    quieto = 0;
  const mouse = mouseEm(peca, sinal),
    volta = (d: number) => {
      const N = ds.length || 1;
      return (((d % N) + N * 1.5) % N) - N / 2;
    };
  const idx = (p: number) => {
    const N = ds.length || 1;
    return ((Math.round(p) % N) + N) % N;
  };
  const mirar = (i: number, avisa = true) => {
    alvo = pos + volta(i - pos);
    quieto = avisa ? 0 : 2;
    ultimo = avisa ? ultimo : i;
  };
  let raio = 280;
  peca.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      alvo += Math.max(-2, Math.min(2, e.deltaY / 60));
      quieto = 0;
    },
    { passive: false, signal: sinal },
  );
  peca.addEventListener(
    "pointerdown",
    (e) => {
      arrasto = { y: e.clientY, alvo, andou: 0 };
      peca.setPointerCapture(e.pointerId);
    },
    { signal: sinal },
  );
  peca.addEventListener(
    "pointermove",
    (e) => {
      if (!arrasto) return;
      const d = e.clientY - arrasto.y;
      arrasto.andou = Math.max(arrasto.andou, Math.abs(d));
      alvo = arrasto.alvo - d / ((raio * Math.PI * 2) / ds.length);
      quieto = 0;
    },
    { signal: sinal },
  );
  peca.addEventListener(
    "pointerup",
    () => {
      if (!arrasto) return;
      if (arrasto.andou < 5) {
        const a = Math.asin(Math.max(-1, Math.min(1, (mouse.y - peca.clientHeight / 2) / raio)));
        alvo = Math.round(pos + a / ((Math.PI * 2) / ds.length));
      }
      arrasto = null;
      alvo = Math.round(alvo);
      quieto = 0;
    },
    { signal: sinal },
  );
  peca.addEventListener(
    "pointercancel",
    () => {
      arrasto = null;
    },
    { signal: sinal },
  );
  peca.addEventListener(
    "keydown",
    (e) => {
      const d = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
      if (d) {
        e.preventDefault();
        e.stopPropagation();
        alvo = Math.round(alvo) + d;
        quieto = 0;
      }
    },
    { signal: sinal },
  );
  tela(tecido(peca), sinal, (ctx, W, H, dt, s) => {
    if (!ds.length) return;
    if (REDUZ) {
      pos = Math.round(alvo);
      v = 0;
    } else {
      v += ((alvo - pos) * 46 - v * 9.5) * dt;
      pos += v * dt;
    }
    if (!arrasto && Math.abs(v) < 0.12 && Math.abs(alvo - pos) < 0.06) {
      quieto += dt;
      if (quieto > 0.12 && Math.abs(alvo - Math.round(alvo)) > 0.001) {
        alvo = Math.round(alvo);
      }
      const i = idx(alvo);
      if (quieto > 0.16 && quieto < 2 && i !== ultimo) {
        ultimo = i;
        const parado = ds[i];
        if (parado !== undefined) aoParar(parado);
      }
    }
    const N = ds.length,
      passo = (Math.PI * 2) / N,
      R = (raio = H / 2 - 4),
      cy = H / 2,
      giro = pos + (REDUZ ? 0 : Math.sin(s * 0.8) * 0.11),
      x0 = 22,
      rx = 30,
      BASE = 36,
      LM = Math.min(150, W - 142),
      CASCA = 0.9,
      cereja = css("--sinal"),
      azul = css("--eletrico"),
      papel = css("--papel");
    const P = (u: number, a: number, r = 1): Ponto => [x0 + rx + u - rx * Math.cos(a) * r, cy + Math.sin(a) * R * r];
    ctx.strokeStyle = TINTA;
    for (let k = 0; k < N * 5; k++) {
      const a = volta(k / 5 - giro) * passo,
        c = Math.cos(a);
      if (c < 0.02) continue;
      ctx.globalAlpha = 0.25 + 0.75 * c;
      ctx.lineWidth = 1.4;
      const [x, y] = P(0, a),
        l = k % 5 ? 7 : 13;
      linha(ctx, x - 20, y, x - 20 + l, y);
    }
    ctx.globalAlpha = 1;
    ctx.textBaseline = "middle";
    ctx.beginPath();
    ctx.ellipse(x0 + rx + BASE, cy, rx, R, 0, 0, 6.3);
    ctx.fillStyle = papel;
    ctx.fill();
    ctx.strokeStyle = TINTA;
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.lineWidth = 1;
    for (let j = 0; j < N * 3; j++) {
      const a = (j / 3 - giro) * passo;
      ctx.globalAlpha = j % 3 ? 0.22 : 0.5;
      linha(ctx, ...P(BASE, a, 0.16), ...P(BASE, a, 1));
    }
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.ellipse(x0 + rx + BASE, cy, rx * 0.16, R * 0.16, 0, 0, 6.3);
    ctx.fillStyle = papel;
    ctx.fill();
    ctx.stroke();
    const rotulo: [string, number, number, number, TipoDeDia][] = [];
    ds.map((d, i) => {
      mola(d.h, dt, 40, 8);
      return { d, i, a: volta(i - giro) * passo };
    })
      .filter((o) => Math.cos(o.a) > 0.02)
      .sort((p, q) => Math.cos(p.a) - Math.cos(q.a))
      .forEach(({ d, i, a }) => {
        const c = Math.cos(a),
          a1 = a - passo * 0.47,
          a2 = a + passo * 0.47,
          foco = Math.max(0, 1 - Math.abs(volta(i - pos)) / 0.8),
          len = BASE + d.h.v * LM * Math.min(1, c / 0.25) + foco * 8,
          cor = d.tipo === "hoje" ? cereja : d.tipo === "entra" ? azul : TINTA,
          cheio = d.tipo !== "vem" && d.tipo !== "nada",
          fraco = d.tipo === "nada",
          borda = cheio ? papel : fraco ? FRACO : TINTA,
          fundo = cheio ? cor : papel;
        const face = (ps: Ponto[], riscos: [Ponto, Ponto][], forca: number) => {
          area(ctx, ps, fundo);
          ctx.strokeStyle = borda;
          ctx.lineWidth = cheio ? 1 : 1.2;
          ctx.stroke();
          ctx.lineWidth = 1;
          ctx.globalAlpha = forca;
          riscos.forEach(([p, q]) => linha(ctx, ...p, ...q));
          ctx.globalAlpha = 1;
        };
        const parede = (b: number) =>
          face(
            [P(0, b), P(len, b), P(len, b, CASCA), P(0, b, CASCA)],
            [0.25, 0.5, 0.75].map((q) => {
              const r = 1 - (1 - CASCA) * q;
              return [P(BASE, b, r), P(len, b, r)];
            }),
            0.5,
          );
        if (a1 > 0) parede(a1);
        if (a2 < 0) parede(a2);
        const arco = (u: number, r: number, volta2 = false) => Array.from({ length: 5 }, (_, j) => P(u, volta2 ? a2 + ((a1 - a2) * j) / 4 : a1 + ((a2 - a1) * j) / 4, r));
        face(
          [...arco(len, 1), ...arco(len, CASCA, true)],
          [0.2, 0.4, 0.6, 0.8].map((q) => {
            const b = a1 + (a2 - a1) * q;
            return [P(len, b), P(len, b, CASCA)];
          }),
          0.7,
        );
        face(
          [...arco(0, 1), ...arco(len, 1, true)],
          fraco
            ? []
            : [0.14, 0.28, 0.42, 0.57, 0.71, 0.86].map((q) => {
                const b = a1 + (a2 - a1) * q;
                return [P(BASE + 2, b), P(len - 1, b)];
              }),
          cheio ? 0.6 : 0.75,
        );
        const [xa, ya] = P(0, a),
          alt = P(0, a2)[1] - P(0, a1)[1],
          [xb] = P(len, a, CASCA);
        if (alt > 13) {
          ctx.fillStyle = cheio ? (cor === TINTA ? PAPEL : "#fff") : fraco ? APOIO : TINTA;
          ctx.font = `500 ${Math.round(11 + 9 * Math.max(0, c - 0.5) * 2 * (0.6 + 0.4 * foco))}px Geist, sans-serif`;
          ctx.textAlign = "center";
          ctx.fillText(String(d.dia), xa + 18, ya + 1);
          ctx.textAlign = "left";
        }
        if (alt > 15 && d.rot) rotulo.push([d.rot, Math.max(xb + 12, x0 + rx * 2 + BASE + 8), ya + 1, foco, d.tipo]);
      });
    ctx.lineJoin = "round";
    rotulo.forEach(([txt, x, y, foco, tipo]) => {
      ctx.font = `${foco > 0.5 ? "500 13px" : "11px"} ${css("--mono")}`;
      ctx.strokeStyle = papel;
      ctx.lineWidth = 6;
      ctx.strokeText(txt, x, y);
      ctx.fillStyle = tipo === "hoje" ? css("--sinal-texto") : tipo === "entra" ? css("--eletrico-texto") : foco > 0.5 ? TINTA : APOIO;
      ctx.fillText(txt, x, y);
    });
  });
  return {
    por: (lista, hoje, entrada) => {
      const max = Math.max(...lista.map((l) => l.v), 1);
      ds = lista.map((l, i) => {
        const h = ds[i]?.h ?? nova(0);
        if (entrada) {
          h.v = 0;
          h.d = 0;
        }
        h.alvo = l.v ? 0.08 + 0.92 * Math.sqrt(l.v / max) : 0;
        return { ...l, h };
      });
      if (entrada) {
        pos = REDUZ ? hoje : hoje - 9;
        v = 0;
        alvo = hoje;
        ultimo = hoje;
        quieto = 2;
      }
    },
    ir: (i) => {
      if (i >= 0 && i < ds.length) mirar(i, false);
    },
    girar: (i) => mirar(i),
    empurra: () => {
      v += 7;
    },
    estado: () => ({ n: ds.length, foco: idx(pos), cheias: ds.filter((d) => d.v).length }),
  };
}
