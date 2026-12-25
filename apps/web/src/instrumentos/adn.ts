import { REDUZ, css, tela, mola, nova, TINTA, APOIO, linha, ponto, mouseEm, area, espalha, rotulos, poeRot, tecido, noBotao, type Marcado, type Rotulo } from "./base";
export interface Trecho extends Rotulo {
  f: number;
  fim: number;
}

type TrechoVivo = Marcado<Trecho> & { agora: boolean };

export interface Adn {
  por: (f: number | null, lista: readonly Trecho[], entrada: boolean) => void;
  pulso: () => void;
  valor: () => number;
  horaEm: (clientY: number) => string;
  mira: (clientY: number | null) => void;
}

export function adn(peca: HTMLElement, sinal: AbortSignal, { aoAnotar, soltando }: { aoAnotar: (hora: string) => void; soltando: () => boolean }): Adn {
  const n = nova(0),
    mouse = mouseEm(peca, sinal),
    M = 20,
    cx = 102,
    A = 62;
  let ps: TrechoVivo[] = [],
    pulsos: { p: number; v: number }[] = [],
    giro = 0,
    vel = 0.5,
    alto = 1,
    alvoSolta: number | null = null,
    temAgora = true;
  const meiaHora = (y: number) => Math.round(Math.max(0, Math.min(1, (y - M) / (alto - M * 2))) * 32) / 32;
  const hora = (f: number) => {
    const m = Math.round(f * 960) + 360;
    return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  };
  const pulsar = (f: number) => pulsos.push({ p: f, v: 1 }, { p: f, v: -1 });
  peca.addEventListener(
    "click",
    (e) => {
      if (noBotao(e)) return;
      pulsar((mouse.y - M) / alto);
      aoAnotar(hora(meiaHora(mouse.y)));
    },
    { signal: sinal },
  );
  tela(tecido(peca), sinal, (ctx, W, H, dt, s) => {
    alto = H;
    mola(n, dt, 20, 8);
    vel += ((mouse.dentro || soltando() ? 1.4 : 0.5) - vel) * dt * 2;
    giro = REDUZ ? 0.6 : giro + dt * vel;
    pulsos = pulsos.filter((p) => (p.p += p.v * dt * 0.9) < 1.2 && p.p > -0.2);
    const L = H - M * 2,
      yDe = (f: number) => M + Math.max(0, Math.min(1, f)) * L,
      yn = temAgora ? yDe(n.v) : -40,
      T = (Math.PI * 2) / Math.max(150, L / 3.2);
    const cereja = css("--sinal"),
      papel = css("--papel"),
      perto = alvoSolta ?? (mouse.dentro ? mouse.y : null);
    const em = (y: number) => {
      let a = A;
      pulsos.forEach((p) => {
        a += 16 * Math.exp(-((((y - M) / L - p.p) / 0.035) ** 2));
      });
      if (perto !== null) a += 9 * Math.exp(-(((y - perto) / 44) ** 2));
      const g = y * T - giro;
      return { a, c: Math.cos(g), z: Math.sin(g) };
    };
    const ocup = (y: number) => ps.some((p) => !p.agora && y >= yDe(p.f) && y <= yDe(p.fim)),
      cor = (y: number) => (ocup(y) || y >= yn ? TINTA : "#b4b0a7");
    const TOMBO = 5,
      MEIA = 7,
      passo = 3,
      lugar = (y: number, sg: number) => {
        const e = em(y);
        return { x: cx + e.c * e.a * sg, y: y + e.z * sg * TOMBO, z: e.z * sg, o: y };
      };
    const fita = (sg: number, frente: boolean) => {
      ctx.lineCap = "butt";
      for (let y = M, j = 0; y < H - M; y += passo, j++) {
        const p = lugar(y, sg),
          q = lugar(Math.min(H - M, y + passo), sg);
        if (frente ? p.z < 0 : p.z >= 0) continue;
        const viva = ocup(y) || y >= yn,
          cheia = frente && viva,
          c = viva ? TINTA : "#aaa69c";
        area(
          ctx,
          [
            [p.x, p.y - MEIA],
            [q.x, q.y - MEIA - 0.6],
            [q.x, q.y + MEIA + 0.6],
            [p.x, p.y + MEIA],
          ],
          cheia ? TINTA : papel,
        );
        ctx.strokeStyle = c;
        ctx.lineWidth = frente ? 1.4 : 1;
        ctx.globalAlpha = frente ? 1 : 0.55;
        linha(ctx, p.x, p.y - MEIA, q.x, q.y - MEIA);
        linha(ctx, p.x, p.y + MEIA, q.x, q.y + MEIA);
        if (j % 2 === 0) {
          ctx.strokeStyle = cheia ? papel : c;
          ctx.lineWidth = 1;
          ctx.globalAlpha = cheia ? 0.55 : frente ? 0.75 : 0.4;
          linha(ctx, p.x, p.y - MEIA + 1, p.x, p.y + MEIA - 1);
        }
        ctx.globalAlpha = 1;
      }
    };
    const degrau = (y: number) => {
      const a = lugar(y, 1),
        b = lugar(y, -1);
      linha(ctx, a.x, a.y, b.x, b.y);
    };
    fita(1, false);
    fita(-1, false);
    ctx.strokeStyle = TINTA;
    ctx.lineWidth = 2.4;
    ps.filter((p) => !p.agora).forEach((p) => {
      for (let y = yDe(p.f); y <= yDe(p.fim); y += 1) degrau(y);
    });
    for (let y = M + 4; y <= H - M; y += 8) {
      const o = ocup(y);
      ctx.strokeStyle = o ? papel : cor(y);
      ctx.globalAlpha = o ? 0.6 : 0.8;
      ctx.lineWidth = o ? 1.2 : 1.5;
      degrau(y);
    }
    ctx.globalAlpha = 1;
    fita(1, true);
    fita(-1, true);
    const mira = perto === null ? null : meiaHora(perto);
    ctx.font = `11px ${css("--mono")}`;
    ctx.textBaseline = "middle";
    ctx.fillStyle = APOIO;
    for (let h = 6; h <= 22; h += 2) {
      const y = yDe((h - 6) / 16);
      if (mira === null || Math.abs(y - yDe(mira)) > 15) ctx.fillText(`${String(h).padStart(2, "0")}H`, 0, y);
    }
    ps.forEach((p) => {
      p.y = p.agora ? yn : (yDe(p.f) + yDe(p.fim)) / 2;
    });
    espalha(ps, 40, 18, H - 18);
    ps.forEach((p) => {
      poeRot(p);
      if (p.agora) return;
      const e = em(p.y),
        x = cx + Math.abs(e.c) * e.a + 4;
      ctx.strokeStyle = TINTA;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, p.y);
      ctx.lineTo(Math.max(x, 176), p.y);
      ctx.lineTo(188, p.ry);
      ctx.stroke();
    });
    if (mira !== null) {
      const y = yDe(mira);
      ctx.setLineDash([2, 4]);
      ctx.strokeStyle = TINTA;
      ctx.lineWidth = 1;
      linha(ctx, 38, y, 180, y);
      ctx.setLineDash([]);
      ctx.fillStyle = TINTA;
      ctx.fillText(hora(mira), 0, y);
    }
    if (temAgora) {
      const ag = ps.find((p) => p.agora);
      ctx.strokeStyle = cereja;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - A - 8, yn);
      ctx.lineTo(178, yn);
      ctx.lineTo(188, ag ? ag.ry : yn);
      ctx.stroke();
      ponto(ctx, cx + Math.cos(s * 1.1) * A * 0.9, yn, 8, cereja);
    }
  });
  return {
    por: (f, lista, entrada) => {
      temAgora = f !== null;
      n.alvo = f ?? 0;
      if (entrada && !REDUZ) {
        n.v = 0;
        n.d = 0;
      }
      ps = [...lista.map((l) => ({ ...l, agora: false })), ...(f !== null ? [{ f, fim: f, agora: true, rot: "agora", txt: "", cls: "agora" }] : [])]
        .map((l): TrechoVivo => ({ ...l, y: 0, ry: 0, el: null }))
        .sort((a, b) => a.f - b.f);
      rotulos(peca, ps);
    },
    pulso: () => pulsar(n.v),
    valor: () => n.v,
    horaEm: (cy) => hora(meiaHora(cy - peca.getBoundingClientRect().top)),
    mira: (cy) => {
      alvoSolta = cy === null ? null : cy - peca.getBoundingClientRect().top;
    },
  };
}
