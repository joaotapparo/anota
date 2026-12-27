import { PAPEL, REDUZ, TINTA, area, chamada, css, espalha, linha, mola, mouseEm, nova, poeRot, rotulos, tecido, tela, traca, type Marcado, type Mola, type Ponto, type Rotulo } from "./base";

export interface Pino extends Rotulo {
  id: string;
  nivel: number;
}

type Vivo = Marcado<Pino> & { fora: Mola; sai: Mola };

export interface Fechadura {
  por: (lista: readonly Pino[], entrada: boolean) => void;
}

const CORTE = 112;
const X0 = 6;
const X1 = 172;
const Y0 = 22;
const FUNDO = 14;

function corpo(ctx: CanvasRenderingContext2D, a: number, b: number, y0: number, y1: number, inclina: 1 | -1): void {
  const lado: Ponto[] = [[b, y0], [b + FUNDO, y0 - 10], [b + FUNDO, y1 - 10], [b, y1]];
  const topo: Ponto[] = [[a, y0], [a + FUNDO, y0 - 10], [b + FUNDO, y0 - 10], [b, y0]];
  const cara: Ponto[] = [[a, y0], [b, y0], [b, y1], [a, y1]];
  for (const q of [lado, topo, cara]) {
    area(ctx, q, PAPEL);
    traca(ctx, q, TINTA, 1.5);
  }
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.4;
  for (let y = y0 + 6; y < y1; y += 6) linha(ctx, b + 1, y, b + FUNDO - 1, y - 9);
  ctx.save();
  ctx.beginPath();
  ctx.rect(a, y0, b - a, y1 - y0);
  ctx.clip();
  ctx.globalAlpha = 0.22;
  for (let y = y0 - 200; y < y1 + 200; y += 7) linha(ctx, a, y, b, y + inclina * (b - a));
  ctx.restore();
  ctx.globalAlpha = 1;
}

function pino(ctx: CanvasRenderingContext2D, a: number, b: number, y: number, r: number, fase: number, cor: string | null): void {
  const k = r * 0.3;
  ctx.beginPath();
  ctx.moveTo(a, y - r);
  ctx.lineTo(b, y - r);
  ctx.ellipse(b, y, k, r, 0, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(a, y + r);
  ctx.ellipse(a, y, k, r, 0, Math.PI / 2, -Math.PI / 2);
  ctx.closePath();
  ctx.fillStyle = cor ?? PAPEL;
  ctx.fill();
  ctx.strokeStyle = cor === null ? TINTA : PAPEL;
  ctx.lineWidth = 1;
  for (let i = 0; i < 9; i += 1) {
    const v = ((i / 9 + fase / 3) % 1) * Math.PI - Math.PI / 2;
    ctx.globalAlpha = 0.2 + Math.cos(v) * 0.4;
    linha(ctx, a + 2, y + Math.sin(v) * r, b + Math.cos(v) * k - 1, y + Math.sin(v) * r);
  }
  ctx.globalAlpha = 1;
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = cor === TINTA ? PAPEL : TINTA;
  ctx.beginPath();
  ctx.ellipse(b, y, k, r, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = TINTA;
  linha(ctx, a, y - r, b, y - r);
  linha(ctx, a, y + r, b, y + r);
}

export function fechadura(peca: HTMLElement, sinal: AbortSignal): Fechadura {
  let ps: Vivo[] = [];
  let fase = 0;
  const mouse = mouseEm(peca, sinal);
  const abre = nova(0);
  tela(tecido(peca), sinal, (ctx, _, H, dt, s) => {
    if (ps.length === 0) return;
    const cereja = css("--sinal");
    const y1 = H - 12;
    const L = (y1 - Y0) / ps.length;
    const r = Math.min(17, L * 0.3);
    ctx.lineJoin = "round";
    fase += REDUZ ? 0 : dt * 0.5;
    mola(abre, dt, 30, 7);
    const desce = abre.v * 12;
    corpo(ctx, CORTE, X1, Y0 + desce, y1 + desce, 1);
    corpo(ctx, X0, CORTE, Y0, y1, -1);
    for (const [i, p] of ps.entries()) {
      const y = Y0 + (i + 0.5) * L;
      const tem = p.nivel === 2;
      const canal = r + 4;
      mola(p.fora, dt, 70, 8);
      mola(p.sai, dt, 90, 12);
      p.sai.alvo = mouse.dentro && Math.abs(mouse.y - y) < L / 2 ? 1 : 0;
      p.y = y;
      const m = CORTE + p.fora.v * 30 + (REDUZ || tem ? 0 : Math.sin(s * 2 + i * 1.3) * 1.5) - (tem ? 0 : p.sai.v * 5);
      const a = m - 44;
      const buraco: Ponto[] = [[X0 + 8, y - canal], [X1 - 6, y - canal], [X1 - 6, y + canal], [X0 + 8, y + canal]];
      area(ctx, buraco, PAPEL);
      traca(ctx, buraco, TINTA, 1.2);
      const ini = X0 + 11;
      const vao = (a - 6 - ini) / 6;
      ctx.lineWidth = 1.5;
      for (let k = 0; k < 6; k += 1) {
        ctx.globalAlpha = 0.4;
        linha(ctx, ini + (k + 0.5) * vao, y + r * 0.8, ini + (k + 1) * vao, y - r * 0.8);
        ctx.globalAlpha = 1;
        linha(ctx, ini + k * vao, y - r * 0.8, ini + (k + 0.5) * vao, y + r * 0.8);
      }
      pino(ctx, m + 3, Math.min(X1 - 10, m + 46 - p.fora.v * 28), y + (tem ? desce : 0), r, fase, p.nivel > 0 ? TINTA : null);
      pino(ctx, a, m, y, r, fase, tem ? TINTA : null);
      if (!tem && m > CORTE + 2) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(CORTE, y - canal, m - CORTE + 6, canal * 2);
        ctx.clip();
        pino(ctx, a, m, y, r, fase, p.nivel === 0 ? cereja : TINTA);
        ctx.restore();
      }
    }
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = TINTA;
    ctx.lineWidth = 1.5;
    linha(ctx, CORTE, 4, CORTE, H);
    ctx.setLineDash([]);
    for (const p of espalha([...ps], 34, 18, H - 16)) {
      poeRot(p);
      chamada(ctx, X1 + FUNDO + 3, p.y, 194, 206, p.ry);
    }
  });
  return {
    por: (lista, entrada) => {
      ps = lista.map((l) => {
        const antes = entrada ? undefined : ps.find((p) => p.id === l.id);
        const p: Vivo = { y: 0, ry: 0, el: null, fora: antes?.fora ?? nova(1), sai: antes?.sai ?? nova(0), ...l };
        p.fora.alvo = [1, 0.45, 0][l.nivel] ?? 1;
        return p;
      });
      abre.alvo = ps.every((p) => p.nivel === 2) ? 1 : 0;
      rotulos(peca, ps);
    },
  };
}
