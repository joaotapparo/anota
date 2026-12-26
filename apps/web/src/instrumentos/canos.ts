import { FRACO, REDUZ, css, tela, mola, nova, TINTA, APOIO, linha, ponto, mouseEm, chamada, espalha, rotulos, poeRot, tecido, noBotao, type Mola, type Marcado, type Rotulo } from "./base";
export interface Cano extends Rotulo {
  id: string;
  dia: number;
  valor: number;
  ativa: boolean;
}

type Vivo = Marcado<Cano> & { peso: number; a: Mola; g: Mola; vira: number; espera: number; x: number };

export interface Canos {
  por: (lista: readonly Cano[], mes: { entra: number; livre: number; dia: number }, entrada: boolean) => void;
  estado: () => number[];
}

export function canos(peca: HTMLElement, sinal: AbortSignal, { aoFechar }: { aoFechar: (id: string) => void }): Canos {
  let ps: Vivo[] = [],
    pontas: (Marcado<Rotulo> & { x: number })[] = [],
    sob = -1,
    giro = 0,
    hoje = 0,
    fluxo = 0;
  const mouse = mouseEm(peca, sinal),
    cx = 76,
    R0 = 44,
    T = 0.26,
    macio = (x: number) => {
      const v = Math.max(0, Math.min(1, x));
      return v * v * (3 - 2 * v);
    };
  peca.addEventListener(
    "click",
    (e) => {
      const alvo = ps[sob];
      if (!noBotao(e) && alvo !== undefined) aoFechar(alvo.id);
    },
    { signal: sinal },
  );
  tela(tecido(peca), sinal, (ctx, W, H, dt, s) => {
    const papel = css("--papel"),
      cereja = css("--sinal"),
      azul = css("--eletrico"),
      y1 = 24,
      y2 = H - 26,
      n = Math.max(1, ps.length),
      vao = (H - 180) / n,
      yi = (i: number) => 92 + (i + 0.5) * vao;
    giro += REDUZ ? 0 : dt * 0.25;
    fluxo += REDUZ ? 0 : dt * 24;
    sob = mouse.dentro && mouse.x < 190 ? ps.findIndex((p, i) => Math.abs(mouse.y - yi(i)) < Math.min(26, vao / 2)) : -1;
    peca.style.cursor = sob >= 0 ? "pointer" : "";
    let f = 1;
    const rs = [R0];
    ps.forEach((p, i) => {
      if (p.espera > 0 && !REDUZ) p.espera -= dt;
      else mola(p.a, dt, 60, 9);
      mola(p.g, dt, 60, 9);
      if (sob === i) p.vira += dt * 2.4;
      f -= p.peso * Math.max(0, p.a.v);
      rs.push(Math.max(4, R0 * Math.sqrt(Math.max(0, f))));
    });
    const maior = Math.max(0.01, ...ps.map((p) => p.peso)),
      ajuste = Math.min(1, (vao * 0.34) / (R0 * Math.sqrt(maior))),
      passo = Math.min(34, vao * 0.7);
    const raio = (y: number) => {
      let r = R0;
      ps.forEach((p, i) => {
        r += (rs[i + 1]! - rs[i]!) * macio((y - yi(i) + 4) / passo);
      });
      return r;
    };
    const trecho = (a: number, b: number, cor: string, risco: string) => {
      const ys: number[] = [];
      for (let y = a; y < b; y += 4) ys.push(y);
      ys.push(b);
      const ra = raio(a),
        rb = raio(b);
      ctx.beginPath();
      ys.forEach((y, i) => (i ? ctx.lineTo(cx - raio(y), y) : ctx.moveTo(cx - ra, y)));
      ctx.ellipse(cx, b, rb, rb * T, 0, Math.PI, 0, true);
      ys.slice()
        .reverse()
        .forEach((y) => ctx.lineTo(cx + raio(y), y));
      ctx.ellipse(cx, a, ra, ra * T, 0, 0, Math.PI);
      ctx.closePath();
      ctx.fillStyle = cor;
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = risco;
      ctx.lineWidth = 1;
      ctx.globalAlpha = cor === papel ? 0.34 : 0.55;
      ctx.beginPath();
      for (let j = 0; j < 22; j++) {
        const th = (j / 22) * Math.PI * 2 + giro,
          c = Math.cos(th),
          x = Math.sin(th);
        if (c < 0.05) continue;
        ys.forEach((y) => {
          const r = raio(y);
          ctx.lineTo(cx + x * r, y + c * r * T);
        });
      }
      ctx.stroke();
      ctx.globalAlpha = cor === papel ? 0.5 : 0.7;
      for (let y = y1 + (fluxo % 34); y < b; y += 34) {
        if (y < a - 14) continue;
        const r = raio(y);
        ctx.beginPath();
        ctx.ellipse(cx, y, r, r * T, 0, 0, Math.PI);
        ctx.stroke();
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    };
    trecho(y1, y2, papel, TINTA);
    trecho(y1, y1 + 26, azul, papel);
    trecho(y2 - 26, y2, f < 0 ? cereja : azul, papel);
    ctx.strokeStyle = TINTA;
    ctx.lineWidth = 1.6;
    [-1, 1].forEach((l) => {
      ctx.beginPath();
      for (let y = y1; y <= y2; y += 4) ctx.lineTo(cx + l * raio(y), y);
      ctx.lineTo(cx + l * raio(y2), y2);
      ctx.stroke();
    });
    [y1 + 26, y2 - 26, y2].forEach((y) => {
      const r = raio(y);
      ctx.beginPath();
      ctx.ellipse(cx, y, r, r * T, 0, 0, Math.PI);
      ctx.stroke();
    });
    ctx.beginPath();
    ctx.ellipse(cx, y1, R0 + 4, (R0 + 4) * T, 0, 0, 6.3);
    ctx.fillStyle = papel;
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(cx, y1, R0 - 4, (R0 - 4) * T, 0, 0, 6.3);
    ctx.fillStyle = azul;
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.font = `11px ${css("--mono")}`;
    ctx.textBaseline = "middle";
    ps.forEach((p, i) => {
      const y = yi(i),
        b = Math.max(3, R0 * Math.sqrt(p.peso) * ajuste) * (sob === i ? 1.12 : 1),
        xs = cx + raio(y) * 0.9,
        xe = 160,
        on = p.ativa,
        cheio = on && p.dia <= hoje,
        cor = cheio ? TINTA : papel,
        risco = cheio ? papel : TINTA,
        borda = on ? TINTA : FRACO,
        cap = (x: number, q: number) => {
          ctx.beginPath();
          ctx.ellipse(x, y, q * 0.32, q, 0, 0, 6.3);
        };
      ctx.setLineDash(on ? [] : [3, 3]);
      ctx.beginPath();
      ctx.ellipse(xs, y, b * 0.32, b, 0, Math.PI / 2, Math.PI * 1.5);
      ctx.lineTo(xe, y - b);
      ctx.ellipse(xe, y, b * 0.32, b, 0, -Math.PI / 2, Math.PI / 2);
      ctx.closePath();
      ctx.fillStyle = cor;
      ctx.fill();
      ctx.strokeStyle = borda;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = risco;
      ctx.lineWidth = 1;
      ctx.globalAlpha = on ? 0.55 : 0.2;
      for (let x = xs + 4 + (on ? fluxo % 8 : 0); x < xe - 8; x += 8) {
        ctx.beginPath();
        ctx.ellipse(x, y, b * 0.32, b, 0, -Math.PI / 2, Math.PI / 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      [xs + 7, xe - 1].forEach((x) => {
        const q = b + 3;
        ctx.beginPath();
        ctx.moveTo(x - 5, y - q);
        ctx.lineTo(x, y - q);
        ctx.ellipse(x, y, q * 0.32, q, 0, -Math.PI / 2, Math.PI / 2);
        ctx.lineTo(x - 5, y + q);
        ctx.ellipse(x - 5, y, q * 0.32, q, 0, Math.PI / 2, -Math.PI / 2, true);
        ctx.closePath();
        ctx.fillStyle = cor;
        ctx.fill();
        ctx.strokeStyle = cheio ? papel : borda;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      });
      cap(xe, b * 0.72);
      ctx.fillStyle = papel;
      ctx.fill();
      ctx.strokeStyle = borda;
      ctx.stroke();
      const xv = (xs + 7 + xe - 6) / 2,
        yv = y - b - 6 - 5 * Math.max(0, p.a.v),
        an = p.g.v + p.vira;
      ctx.strokeStyle = borda;
      ctx.lineWidth = 3;
      linha(ctx, xv, y - b, xv, yv);
      ctx.beginPath();
      ctx.ellipse(xv, yv, 12, 4.6, 0, 0, 6.3);
      ctx.fillStyle = papel;
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.lineWidth = 1.1;
      for (let j = 0; j < 3; j++) {
        const a = an + (j * Math.PI) / 3;
        linha(ctx, xv - Math.cos(a) * 11, yv - Math.sin(a) * 4.2, xv + Math.cos(a) * 11, yv + Math.sin(a) * 4.2);
      }
      ctx.beginPath();
      ctx.ellipse(xv, yv, 3, 1.4, 0, 0, 6.3);
      ctx.fillStyle = borda;
      ctx.fill();
      ctx.fillStyle = APOIO;
      ctx.fillText(String(p.dia).padStart(2, "0"), 0, y);
      p.y = y;
      p.x = xe + b * 0.4 + 3;
    });
    const k = ps.filter((p) => p.dia <= hoje).length,
      yh = k === 0 ? yi(0) - vao / 2 : k === ps.length ? yi(k - 1) + vao * 0.6 : (yi(k - 1) + yi(k)) / 2 + 4;
    if (ps.length) {
      const r = raio(yh) + 5,
        th = Math.sin(s * 0.9) * 1.4;
      ctx.strokeStyle = cereja;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, yh, r, r * T, 0, 0, Math.PI);
      ctx.stroke();
      ponto(ctx, cx + Math.sin(th) * r, yh + Math.cos(th) * r * T, 8, cereja);
    }
    pontas.forEach((p, i) => {
      p.y = i === 0 ? y1 + 12 : y2 - 13;
      p.x = cx + 6 + (i === 0 ? R0 : raio(y2));
    });
    const todos = [...ps, ...pontas];
    espalha(todos, 20, 14, H - 16).forEach((p) => {
      poeRot(p);
      chamada(ctx, p.x, p.y, 182, 190, p.ry);
    });
  });
  return {
    por: (lista, { entra, livre, dia }, entrada) => {
      hoje = dia;
      ps = lista.map((l, i) => {
        const v = ps.find((p) => p.id === l.id),
          a = v && !entrada ? v.a : nova(0);
        a.alvo = l.ativa ? 1 : 0;
        const g = v?.g ?? nova(0);
        g.alvo = l.ativa ? 0 : 4.7;
        return { ...l, x: 0, y: 0, ry: 0, el: null, peso: entra ? l.valor / entra : 1 / lista.length, a, g, vira: v?.vira ?? 0, espera: v && !entrada ? 0 : 0.3 + i * 0.1 };
      });
      pontas = [
        { rot: "entra", txt: entra, cls: "ponta29" },
        { rot: livre < 0 ? "falta" : "livre", txt: livre, cls: "ponta29" },
      ].map((p) => ({ ...p, x: 0, y: 0, ry: 0, el: null, txt: `R$ ${new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2 }).format(Math.abs(p.txt) / 100)}` }));
      rotulos(peca, [...ps, ...pontas]);
    },
    estado: () => ps.map((p) => +p.a.v.toFixed(2)),
  };
}
