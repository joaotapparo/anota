import { REDUZ, css, tela, mola, nova, TINTA, APAGADO, linha, area, chamada, espalha, rotulos, poeRot, tecido, type Mola, type Marcado, type Ponto, type Rotulo } from "./base";
export interface ItemDaCesta extends Rotulo {
  id: string;
  pego: boolean;
  forma: number;
}

type Vivo = Marcado<ItemDaCesta> & { k: number; x: Mola; y2: Mola; z: Mola; giro: number; espera: number };

export interface Cesta {
  por: (lista: readonly ItemDaCesta[], entrada: boolean) => void;
  dentro: () => number;
}

export function cesta(peca: HTMLElement, sinal: AbortSignal): Cesta {
  let ps: Vivo[] = [];
  const cx = 98,
    OX = 24,
    OY = -15;
  const forma = (ctx: CanvasRenderingContext2D, k: number, x: number, y: number, z: number, cor: string, risco: string, giro: number) => {
    ctx.strokeStyle = TINTA;
    ctx.lineWidth = 1.3;
    if (k === 1) {
      const r = 14 * z,
        h = 32 * z,
        t = 0.3;
      ctx.beginPath();
      ctx.moveTo(x - r, y - h / 2);
      ctx.lineTo(x - r, y + h / 2);
      ctx.ellipse(x, y + h / 2, r, r * t, 0, Math.PI, 0, true);
      ctx.lineTo(x + r, y - h / 2);
      ctx.closePath();
      ctx.fillStyle = cor;
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = risco;
      ctx.lineWidth = 1;
      ctx.globalAlpha = 0.55;
      for (let j = 0; j < 16; j++) {
        const a = (j / 16) * Math.PI * 2 + giro,
          c = Math.cos(a);
        if (c < 0.08) continue;
        linha(ctx, x + Math.sin(a) * r, y - h / 2 + c * r * t, x + Math.sin(a) * r, y + h / 2 + c * r * t);
      }
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.ellipse(x, y - h / 2, r, r * t, 0, 0, 6.3);
      ctx.fillStyle = cor;
      ctx.fill();
      ctx.strokeStyle = cor === TINTA ? risco : TINTA;
      ctx.lineWidth = 1.3;
      ctx.stroke();
      return;
    }
    const w = (k === 2 ? 40 : 28) * z,
      h = (k === 2 ? 22 : 34) * z,
      dx = 9 * z,
      dy = -7 * z,
      a: Ponto = [x - w / 2 - dx / 2, y - h / 2 - dy / 2],
      q = (u: number, v: number): Ponto => [a[0] + u, a[1] + v],
      traco = cor === TINTA ? risco : TINTA;
    const f = (l: Ponto[], m: () => void) => {
      area(ctx, l, cor);
      ctx.strokeStyle = traco;
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.strokeStyle = risco;
      ctx.lineWidth = 1;
      ctx.globalAlpha = 0.5;
      m();
      ctx.globalAlpha = 1;
    };
    f([q(0, 0), q(w, 0), q(w + dx, dy), q(dx, dy)], () => {
      for (let i = 5 * z; i < w; i += 5) linha(ctx, ...q(i, 0), ...q(i + dx, dy));
    });
    f([q(w, 0), q(w + dx, dy), q(w + dx, h + dy), q(w, h)], () => {
      for (let i = 5; i < h; i += 5) linha(ctx, ...q(w, i), ...q(w + dx, i + dy));
    });
    f([q(0, 0), q(w, 0), q(w, h), q(0, h)], () => {
      for (let i = 5; i < w; i += 5) linha(ctx, ...q(i, 0), ...q(i, h));
    });
  };
  tela(tecido(peca), sinal, (ctx, W, H, dt, s) => {
    const papel = css("--papel"),
      rim = H - 172,
      fundo = H - 20,
      LA = 82,
      LB = 64,
      soltos = ps.filter((p) => !p.pego),
      dentro = ps.filter((p) => p.pego),
      vao = Math.min(64, (rim - 74) / Math.max(1, soltos.length)),
      z = Math.min(1, vao / 52),
      lado = (y: number, l: number) => cx - OX / 2 + l * (LA + ((LB - LA) * (y - rim)) / (fundo - rim)),
      topo = rim - 40 - vao * soltos.length;
    soltos.forEach((p, i) => {
      p.x.alvo = cx + (i % 2 ? 20 : -20);
      p.y2.alvo = Math.max(22, topo / 2) + (i + 0.5) * vao;
      p.z.alvo = z;
    });
    dentro.forEach((p, i) => {
      p.x.alvo = cx - 44 + (i % 3) * 44 + (Math.floor(i / 3) % 2 ? 6 : 0);
      p.y2.alvo = fundo - 26 - Math.floor(i / 3) * 36;
      p.z.alvo = 0.95;
    });
    ps.forEach((p) => {
      if (p.espera > 0 && !REDUZ) {
        p.espera -= dt;
        return;
      }
      mola(p.x, dt, 60, 10);
      mola(p.y2, dt, 70, 8.5);
      mola(p.z, dt, 60, 10);
      p.giro += REDUZ ? 0 : dt * (p.pego ? 0.1 : 0.7);
    });
    const malha = (dx: number, dy: number, cor: string, al: number, n: number) => {
      ctx.strokeStyle = cor;
      ctx.lineWidth = 1.1;
      ctx.globalAlpha = al;
      for (let i = 1; i < n; i++) {
        const t = (i / n) * 2 - 1;
        linha(ctx, lado(rim, t) + dx, rim + dy, lado(fundo, t) + dx, fundo + dy);
      }
      for (let i = 1; i < 6; i++) {
        const y = rim + ((fundo - rim) * i) / 6;
        linha(ctx, lado(y, -1) + dx, y + dy, lado(y, 1) + dx, y + dy);
      }
      ctx.globalAlpha = 1;
    };
    const bal = REDUZ ? 0 : Math.sin(s * 0.8) * 5,
      alca = (dx: number, dy: number) => {
        ctx.beginPath();
        ctx.moveTo(lado(rim, -1) + dx, rim + dy);
        ctx.bezierCurveTo(lado(rim, -1) + dx + bal, rim + dy - 74, lado(rim, 1) + dx + bal, rim + dy - 74, lado(rim, 1) + dx, rim + dy);
        ctx.stroke();
      };
    ctx.strokeStyle = APAGADO;
    ctx.lineWidth = 1.4;
    alca(OX, OY);
    malha(OX, OY, TINTA, 0.2, 14);
    ctx.strokeStyle = TINTA;
    ctx.lineWidth = 1.4;
    linha(ctx, lado(rim, -1) + OX, rim + OY, lado(rim, 1) + OX, rim + OY);
    const ob = (p: Vivo) => forma(ctx, p.forma, p.x.v, p.y2.v + (p.pego || REDUZ ? 0 : Math.sin(s * 1.3 + p.k) * 3), Math.max(0.01, p.z.v), p.pego ? TINTA : papel, p.pego ? papel : TINTA, p.giro);
    dentro
      .slice()
      .sort((a, b) => b.y2.v - a.y2.v)
      .forEach(ob);
    ctx.strokeStyle = TINTA;
    ctx.lineWidth = 1.1;
    ctx.globalAlpha = 0.5;
    for (let i = 1; i < 6; i++) {
      const y = rim + ((fundo - rim) * i) / 6;
      linha(ctx, lado(y, 1), y, lado(y, 1) + OX, y + OY);
    }
    for (let i = 1; i < 3; i++) linha(ctx, lado(rim, 1) + (OX * i) / 3, rim + (OY * i) / 3, lado(fundo, 1) + (OX * i) / 3, fundo + (OY * i) / 3);
    ctx.globalAlpha = 1;
    malha(0, 0, dentro.length ? css("--apagado") : TINTA, dentro.length ? 0.9 : 0.5, 14);
    if (dentro.length) malha(0, 0, TINTA, 0.28, 14);
    ctx.strokeStyle = TINTA;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(lado(rim, -1), rim);
    ctx.lineTo(lado(fundo, -1), fundo);
    ctx.lineTo(lado(fundo, 1), fundo);
    ctx.lineTo(lado(fundo, 1) + OX, fundo + OY);
    ctx.lineTo(lado(rim, 1) + OX, rim + OY);
    ctx.stroke();
    linha(ctx, lado(rim, 1), rim, lado(fundo, 1), fundo);
    [-1, 1].forEach((l) => linha(ctx, lado(rim, l), rim, lado(rim, l) + OX, rim + OY));
    area(
      ctx,
      [
        [lado(rim, -1) - 3, rim - 4],
        [lado(rim, 1) + 3, rim - 4],
        [lado(rim, 1) + 3, rim + 4],
        [lado(rim, -1) - 3, rim + 4],
      ],
      papel,
    );
    ctx.stroke();
    ctx.lineWidth = 2;
    alca(0, -4);
    soltos.forEach(ob);
    soltos.forEach((p) => {
      p.y = p.y2.v;
    });
    espalha(soltos, 34, 16, H - 16).forEach((p) => {
      poeRot(p);
      if (p.el) p.el.style.opacity = p.z.v > 0.3 ? "1" : "0";
      if (p.z.v > 0.3) chamada(ctx, p.x.v + 28 * p.z.v, p.y, 178, 192, p.ry);
    });
  });
  return {
    por: (lista, entrada) => {
      ps = lista.map((l, k) => {
        const v = ps.find((p) => p.id === l.id),
          y = nova(0),
          x = nova(cx);
        x.v = cx;
        y.v = -30;
        return { ...l, y: 0, ry: 0, el: null, k, x: v?.x ?? x, y2: v?.y2 ?? y, z: v?.z ?? nova(1), giro: v?.giro ?? k, espera: v && !entrada ? 0 : k * 0.07 };
      });
      rotulos(
        peca,
        ps.filter((p) => !p.pego),
      );
    },
    dentro: () => ps.filter((p) => p.pego).length,
  };
}
