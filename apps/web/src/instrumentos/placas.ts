import { REDUZ, css, tela, mola, nova, TINTA, linha, mouseEm, area, chamada, espalha, rotulos, poeRot, tecido, type Mola, type Marcado, type Ponto, type Rotulo } from "./base";
export interface Placa extends Rotulo {
  valor: number;
}

type Viva = Marcado<Placa> & { n: number; v: Mola; cai: Mola; espera: number; sobe: number; esp: number; topo: number; px: number };

export interface Placas {
  por: (lista: readonly Placa[], entrada: boolean) => void;
  soma: () => number;
}

export function placas(peca: HTMLElement, sinal: AbortSignal): Placas {
  let ps: Viva[] = [],
    fase = 0;
  const mouse = mouseEm(peca, sinal),
    cx = 100,
    LX = 80,
    LZ = 52,
    T = 0.5;
  const contorno = (() => {
    const r = 14,
      o: Ponto[] = [];
    const cantos: [number, number, number][] = [
      [1, 1, 0],
      [-1, 1, 1],
      [-1, -1, 2],
      [1, -1, 3],
    ];
    cantos.forEach(([sx, sz, q]) => {
      for (let j = 0; j <= 6; j++) {
        const a = ((q + j / 6) * Math.PI) / 2;
        o.push([sx * (LX - r) + Math.cos(a) * r, sz * (LZ - r) + Math.sin(a) * r]);
      }
    });
    const l: Ponto[] = [];
    o.forEach((p, i) => {
      const q = o[(i + 1) % o.length]!,
        n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 5));
      for (let j = 0; j < n; j++) l.push([p[0] + ((q[0] - p[0]) * j) / n, p[1] + ((q[1] - p[1]) * j) / n]);
    });
    return l;
  })();
  tela(tecido(peca), sinal, (ctx, W, H, dt, s) => {
    if (!ps.length) return;
    const papel = css("--papel");
    fase += ((mouse.dentro ? ((mouse.x - cx) / 100) * 0.5 : 0) - fase) * dt * 4;
    const yaw = -0.42 + (REDUZ ? 0 : Math.sin(s * 0.5) * 0.16) + fase,
      co = Math.cos(yaw),
      si = Math.sin(yaw),
      P = (x: number, z: number, y: number): Ponto => [cx + (x * co - z * si) * 0.98, y + (x * si + z * co) * T],
      meia = (LX * Math.abs(si) + LZ * co) * T;
    const util = H - meia * 2 - 24,
      soma = ps.reduce((q, p) => q + p.v.alvo, 0),
      vao = Math.min(50, (util * 0.55) / Math.max(1, ps.length - 1)),
      esc = Math.min(130, util - vao * (ps.length - 1));
    ps.forEach((p) => {
      if (p.espera > 0 && !REDUZ) p.espera -= dt;
      else {
        mola(p.v, dt, 50, 8);
        mola(p.cai, dt, 46, 8);
      }
    });
    let y = 12 + meia;
    ps.forEach((p, i) => {
      p.esp = 3 + (Math.max(0, p.v.v) / soma) * esc;
      p.topo = y + (1 - p.cai.v) * -(H + 40) + (REDUZ ? 0 : Math.sin(s * 1.2 + i * 0.7) * 2);
      y += p.esp + vao;
    });
    const sobra = (H - 12 - meia - (y - vao)) / 2;
    ps.slice()
      .reverse()
      .forEach((p) => {
        const i = ps.indexOf(p),
          y0 = p.topo + sobra,
          perto = mouse.dentro && Math.abs(mouse.y - (y0 + p.esp / 2)) < vao / 2;
        p.sobe += ((perto ? 12 : 0) - p.sobe) * Math.min(1, dt * 9);
        const yt = y0 - p.sobe,
          on = i === 0,
          c = TINTA,
          risco = on ? papel : c,
          topo = contorno.map(([x, z]) => P(x, z, yt));
        topo.forEach((a, j) => {
          const b = topo[(j + 1) % topo.length]!;
          if (b[0] - a[0] >= 0) return;
          area(ctx, [a, b, [b[0], b[1] + p.esp], [a[0], a[1] + p.esp]], on ? c : papel);
          ctx.strokeStyle = risco;
          ctx.lineWidth = 1;
          ctx.globalAlpha = on ? 0.55 : 0.6;
          linha(ctx, a[0], a[1], a[0], a[1] + p.esp);
          ctx.globalAlpha = 1;
          ctx.strokeStyle = c;
          ctx.lineWidth = 1.4;
          linha(ctx, a[0], a[1] + p.esp, b[0], b[1] + p.esp);
        });
        area(ctx, topo, on ? c : papel);
        ctx.strokeStyle = risco;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        if (!on) {
          ctx.strokeStyle = c;
          ctx.stroke();
        }
        ctx.save();
        ctx.clip();
        ctx.strokeStyle = risco;
        ctx.lineWidth = 1;
        const nW = on ? 15 : 9;
        for (let q = 1; q < nW; q++) {
          const z = -LZ + (q / nW) * LZ * 2;
          ctx.globalAlpha = on ? 0.55 : 0.28;
          ctx.beginPath();
          for (let x = -LX; x <= LX; x += 5) {
            const o = on ? Math.sin(x * 0.045 + q * 0.35 + (REDUZ ? 0 : s * 0.9)) * 7 * Math.cos((x / LX) * 1.4) : 0,
              [px, py] = P(x, z + o, yt);
            ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
        ctx.restore();
        ctx.globalAlpha = 1;
        if (on) {
          const cantosDoChip: Ponto[] = [
            [-58, -14],
            [-32, -14],
            [-32, 8],
            [-58, 8],
          ];
          const chip = cantosDoChip.map(([x, z]) => P(x, z, yt - 3));
          area(
            ctx,
            chip.map(([x, y2]): Ponto => [x, y2 + 3]),
            c,
          );
          area(ctx, chip, papel);
          ctx.strokeStyle = c;
          ctx.lineWidth = 1.2;
          ctx.stroke();
          [-7, 1].forEach((z) => linha(ctx, ...P(-58, z, yt - 3), ...P(-32, z, yt - 3)));
          linha(ctx, ...P(-45, -14, yt - 3), ...P(-45, 8, yt - 3));
        }
        p.y = yt + p.esp / 2 + 4;
        p.px = Math.max(...topo.map((q) => q[0])) + 4;
      });
    espalha(ps, 36, 18, H - 18);
    ps.forEach((p) => {
      poeRot(p);
      if (p.el) p.el.style.opacity = p.cai.v > 0.6 ? "1" : "0";
      if (p.cai.v > 0.6) chamada(ctx, p.px, p.y, 190, 200, p.ry);
    });
    ps.sort((a, b) => a.n - b.n);
  });
  return {
    por: (lista, entrada) => {
      ps = lista.map((l, n) => {
        const a = ps.find((p) => p.rot === l.rot),
          velho = a && !entrada,
          v = velho ? a.v : nova(l.valor);
        v.alvo = l.valor;
        if (!velho) v.v = l.valor;
        return { sobe: 0, esp: 0, topo: 0, px: 0, y: 0, ry: 0, el: null, ...l, n, v, cai: velho ? a.cai : nova(1), espera: velho ? 0 : 0.1 + (lista.length - n) * 0.09 };
      });
      rotulos(peca, ps);
    },
    soma: () => ps.reduce((t2, p) => t2 + p.v.v, 0),
  };
}
