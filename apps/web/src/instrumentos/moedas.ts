import { PAPEL, REDUZ, css, tela, mola, nova, TINTA, linha, mouseEm, espalha, rotulos, poeRot, tecido, noBotao, type Mola, type Marcado, type Rotulo } from "./base";
export interface Moeda extends Rotulo {
  f: number;
  cor: string;
}

type Viva = Marcado<Moeda> & { h: Mola; cai: Mola; espera: number; sobe: number; vivo: boolean };

export interface Moedas {
  por: (lista: readonly Moeda[], entrada: boolean) => void;
  soma: () => number;
}

export function moedas(peca: HTMLElement, sinal: AbortSignal): Moedas {
  let cs: Viva[] = [],
    impulso = 0,
    fase = 0;
  const mouse = mouseEm(peca, sinal),
    cx = 92,
    R = 88,
    ry = 22;
  peca.addEventListener(
    "click",
    (e) => {
      if (!noBotao(e)) impulso = 7;
    },
    { signal: sinal },
  );
  tela(tecido(peca), sinal, (ctx, W, H, dt, s) => {
    impulso *= Math.exp(-dt * 1.6);
    fase += REDUZ ? 0 : dt * (0.35 + impulso);
    const util = H - ry * 2 - 8 - cs.length * 9;
    let y = H - ry - 4;
    cs.forEach((c, i) => {
      mola(c.h, dt, 34, 8);
      if (c.espera > 0 && !REDUZ) c.espera -= dt;
      else mola(c.cai, dt, 60, 9);
      const h = Math.max(0, c.h.v) * util,
        topo = y - h,
        perto = mouse.dentro && mouse.y < y + 6 && mouse.y > topo - 6;
      c.sobe += ((perto ? 14 : 0) - c.sobe) * Math.min(1, dt * 9);
      const fora = (1 - c.cai.v) * -(H + 60),
        boia = REDUZ ? 0 : Math.sin(s * 1.4 + i * 0.8) * 1.6,
        b = y + fora + boia,
        t = topo + fora + boia,
        x0 = cx + c.sobe;
      c.vivo = c.f > 0.002 || h > 3;
      c.y = (b + t) / 2 + ry * 0.4;
      if (c.vivo) {
        ctx.fillStyle = css(c.cor);
        ctx.beginPath();
        ctx.moveTo(x0 - R, t);
        ctx.lineTo(x0 - R, b);
        ctx.ellipse(x0, b, R, ry, 0, Math.PI, 0, true);
        ctx.lineTo(x0 + R, t);
        ctx.ellipse(x0, t, R, ry, 0, 0, Math.PI, true);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = PAPEL;
        ctx.lineWidth = 1.2;
        const g = fase * (i % 2 ? -1 : 1);
        for (let k = 0; k < 72; k++) {
          const a = ((k / 72) * Math.PI * 2 + g) % (Math.PI * 2),
            cz = Math.cos(a);
          if (cz < 0.06) continue;
          ctx.globalAlpha = 0.18 + cz * 0.5;
          const x = x0 + Math.sin(a) * R,
            yy = cz * ry;
          linha(ctx, x, t + yy + 3, x, b + yy - 2);
        }
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.ellipse(x0, t, R, ry, 0, 0, 6.3);
        ctx.fillStyle = css(c.cor);
        ctx.fill();
        ctx.strokeStyle = PAPEL;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(x0, t, R * 0.84, ry * 0.8, 0, 0, 6.3);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      y = topo - (c.vivo ? 9 : 0);
    });
    const vis = cs.filter((c) => {
      if (c.el) c.el.style.opacity = c.vivo && c.cai.v > 0.6 ? "1" : "0";
      return c.vivo;
    });
    espalha(vis, 34, 20, H - 16);
    ctx.strokeStyle = TINTA;
    ctx.lineWidth = 1;
    vis.forEach((c) => {
      poeRot(c);
      if (c.cai.v > 0.6) {
        ctx.beginPath();
        ctx.moveTo(cx + R + c.sobe + 3, c.y);
        ctx.lineTo(cx + R + 18, c.ry);
        ctx.lineTo(cx + R + 24, c.ry);
        ctx.stroke();
      }
    });
  });
  return {
    por: (lista, entrada) => {
      cs = lista.map((l, i) => {
        const a = cs.find((c) => c.txt === l.txt),
          novo = !a || entrada,
          h = novo ? nova(l.f) : a.h;
        h.alvo = l.f;
        if (novo) h.v = l.f;
        return { sobe: 0, vivo: true, y: 0, ry: 0, el: null, ...l, h, cai: novo ? nova(1) : a.cai, espera: novo ? 0.15 + i * 0.09 : 0 };
      });
      rotulos(peca, cs);
    },
    soma: () => cs.reduce((t, c) => t + Math.max(0, c.h.v), 0),
  };
}
