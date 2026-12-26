import { FRACO, REDUZ, css, tela, mola, nova, TINTA, ponto, mouseEm, espalha, rotulos, poeRot, tecido, noBotao, type Marcado, type Ponto, type Rotulo } from "./base";
export interface Marca extends Rotulo {
  de: number;
  ate: number;
  ritmo?: boolean;
  meta?: boolean;
}

export interface Garrafa {
  nivel: (f: number, marcas: readonly Marca[], ritmo: number, entrada: boolean) => void;
  respingo: () => void;
  valor: () => number;
}

export function garrafa(peca: HTMLElement, sinal: AbortSignal, { aoBeber }: { aoBeber: () => void }): Garrafa {
  const n = nova(0),
    mouse = mouseEm(peca, sinal),
    cx = 96;
  let marcas: (Marcado<Marca> & { u: number })[] = [],
    ritmo = 0,
    giro = 0,
    amp = 1.6,
    tomb = 0,
    gotas: { y: number; v: number }[] = [],
    aneis: { t: number }[] = [];
  const suave = (t: number) => t * t * (3 - 2 * t);
  const R = (u: number) =>
    u < 0.05 ? 79 + 7 * Math.sin(((u / 0.05) * Math.PI) / 2) : u < 0.52 ? 86 : u < 0.8 ? 86 - 54 * suave((u - 0.52) / 0.28) : u < 0.95 ? 32 : 32 + 8 * suave((u - 0.95) / 0.05);
  peca.addEventListener(
    "click",
    (e) => {
      if (!noBotao(e)) aoBeber();
    },
    { signal: sinal },
  );
  tela(tecido(peca), sinal, (ctx, W, H, dt, s) => {
    mola(n, dt, 30, 6);
    giro += REDUZ ? 0 : dt * (mouse.dentro ? 0.7 : 0.28);
    amp += (1.6 - amp) * dt * 1.3;
    tomb += ((mouse.dentro ? (mouse.x - cx) / 100 : 0) * 9 - tomb) * dt * 4;
    const azul = css("--eletrico"),
      papel = css("--papel"),
      cereja = css("--sinal"),
      Y = (u: number) => H - 24 - u * (H - 48),
      ry = (u: number) => R(u) * 0.23,
      uDe = (f: number) => Math.max(0, Math.min(1.16, f)) * 0.8,
      nv = uDe(n.v),
      passos = 220;
    const perfil = (a: number, b: number, lado: number) =>
      Array.from({ length: passos + 1 }, (_, i): Ponto => {
        const u = a + ((b - a) * i) / passos;
        return [cx + lado * R(u), Y(u)];
      });
    const nivelY = (u: number, th: number) => Y(u) + Math.cos(th) * ry(u) + Math.sin(th) * tomb + (REDUZ ? 0 : Math.sin(th * 3 + s * 2.4) * amp * 0.6 + Math.sin(th * 2 - s * 1.7) * amp * 0.5);
    const meridiano = (th: number, a: number, b: number, agua: boolean) => {
      ctx.beginPath();
      for (let i = 0; i <= 40; i++) {
        const u = a + ((b - a) * i) / 40,
          x = cx + Math.sin(th) * R(u),
          y = agua && i === 40 ? nivelY(b, th) : Y(u) + Math.cos(th) * ry(u);
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    };
    ctx.lineWidth = 1;
    ctx.strokeStyle = FRACO;
    for (let j = 0; j < 36; j++) {
      const th = ((j / 36) * Math.PI * 2 + giro) % (Math.PI * 2),
        c = Math.cos(th);
      ctx.globalAlpha = c > 0 ? 0.35 + 0.5 * c : 0.16;
      meridiano(th, nv, 1, false);
    }
    ctx.globalAlpha = 1;
    if (nv > 0.004) {
      ctx.beginPath();
      perfil(nv, 0, -1).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, nivelY(nv, -Math.PI / 2))));
      ctx.ellipse(cx, Y(0), R(0), ry(0), 0, Math.PI, 0, true);
      perfil(0, nv, 1).forEach(([x, y]) => ctx.lineTo(x, y));
      for (let i = 0; i <= 40; i++) {
        const th = Math.PI / 2 - (i / 40) * Math.PI;
        ctx.lineTo(cx + Math.sin(th) * R(nv), nivelY(nv, th));
      }
      ctx.closePath();
      ctx.fillStyle = azul;
      ctx.fill();
      ctx.strokeStyle = papel;
      ctx.lineWidth = 1.2;
      for (let j = 0; j < 60; j++) {
        const th = ((j / 60) * Math.PI * 2 + giro) % (Math.PI * 2),
          c = Math.cos(th);
        if (c < 0.05) continue;
        ctx.globalAlpha = 0.14 + c * 0.4;
        meridiano(th, 0.012, nv, true);
      }
      ctx.globalAlpha = 1;
      ctx.lineWidth = 1.8;
      marcas.slice(0, -1).forEach((m) => {
        const u = uDe(m.ate);
        if (u >= nv - 0.01) return;
        ctx.beginPath();
        ctx.ellipse(cx, Y(u), R(u), ry(u), 0, 0, Math.PI);
        ctx.stroke();
      });
      ctx.beginPath();
      for (let i = 0; i <= 60; i++) {
        const th = (i / 60) * Math.PI * 2,
          x = cx + Math.sin(th) * R(nv),
          y = nivelY(nv, th);
        ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fillStyle = azul;
      ctx.fill();
      ctx.strokeStyle = papel;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      aneis = aneis.filter((a) => (a.t += dt * 0.8) < 1);
      ctx.lineWidth = 1.4;
      aneis.forEach((a) => {
        if (a.t < 0) return;
        ctx.globalAlpha = 1 - a.t;
        ctx.beginPath();
        ctx.ellipse(cx, Y(nv), R(nv) * a.t, ry(nv) * a.t, 0, 0, 6.3);
        ctx.stroke();
      });
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = TINTA;
    ctx.lineWidth = 1.6;
    ctx.lineJoin = "round";
    [-1, 1].forEach((l) => {
      ctx.beginPath();
      perfil(0, 1, l).forEach(([x, y]) => ctx.lineTo(x, y));
      ctx.stroke();
    });
    ctx.beginPath();
    ctx.ellipse(cx, Y(0), R(0), ry(0), 0, 0, Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(cx, Y(1), R(1), ry(1), 0, 0, 6.3);
    ctx.stroke();
    gotas = gotas.filter((g) => {
      g.v += 1500 * dt;
      g.y += g.v * dt;
      if (g.y >= Y(nv)) {
        amp = 7;
        n.d += 0.9;
        aneis.push({ t: 0 }, { t: -0.18 }, { t: -0.36 });
        return false;
      }
      ctx.beginPath();
      ctx.ellipse(cx, g.y, 7, 7 + Math.min(9, g.v / 90), 0, 0, 6.3);
      ctx.fillStyle = azul;
      ctx.fill();
      return true;
    });
    const um = uDe(1);
    ctx.setLineDash([3, 4]);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(cx, Y(um), R(um), ry(um), 0, 0, Math.PI);
    ctx.stroke();
    ctx.setLineDash([]);
    const ps = marcas.map((m) => {
      m.y = Y(uDe((m.de + m.ate) / 2));
      m.u = uDe((m.de + m.ate) / 2);
      if (m.meta) {
        m.y = Y(um);
        m.u = um;
      }
      if (m.ritmo) {
        m.u = uDe(ritmo);
        m.y = Y(m.u);
      }
      return m;
    });
    espalha(ps, 34, 14, H - 14);
    ps.forEach((p) => {
      poeRot(p);
      const x = cx + R(p.u) + 4;
      ctx.strokeStyle = p.ritmo ? cereja : TINTA;
      ctx.lineWidth = p.ritmo ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(x, p.y);
      ctx.lineTo(Math.max(x, 192), p.y);
      ctx.lineTo(202, p.ry);
      ctx.stroke();
    });
    const ur = uDe(ritmo);
    ctx.strokeStyle = cereja;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, Y(ur), R(ur) + 3, ry(ur) + 1, 0, 0, Math.PI);
    ctx.stroke();
    const th = Math.sin(s * 0.8) * 1.35;
    ponto(ctx, cx + Math.sin(th) * (R(ur) + 3), Y(ur) + Math.cos(th) * (ry(ur) + 1), 8, cereja);
  });
  return {
    nivel: (f, lista, r, entrada) => {
      n.alvo = f;
      ritmo = r;
      if (entrada) {
        n.v = REDUZ ? f : 0;
        n.d = 0;
      }
      marcas = lista.map((l) => ({ ...l, y: 0, ry: 0, el: null, u: 0 }));
      rotulos(peca, marcas);
    },
    respingo: () => {
      if (!REDUZ) gotas.push({ y: 4, v: 60 });
    },
    valor: () => n.v,
  };
}
