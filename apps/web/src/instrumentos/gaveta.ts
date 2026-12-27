import { PAPEL, REDUZ, TINTA, area, chamada, css, espalha, linha, mola, mouseEm, noBotao, nova, poeRot, rotulos, tecido, tela, traca, type Marcado, type Mola, type Ponto, type Rotulo } from "./base";

export interface Pasta extends Rotulo {
  id: string;
  on: boolean;
  alerta: boolean;
  sel: boolean;
}

type Viva = Marcado<Pasta> & { sobe: Mola; cheio: Mola; cai: Mola; x: number; sob: boolean };

export interface Gaveta {
  por: (lista: readonly Pasta[], entrada: boolean) => void;
}

const X = 6;
const LARGURA = 168;

export function gaveta(peca: HTMLElement, sinal: AbortSignal, { aoEscolher }: { aoEscolher: (id: string) => void }): Gaveta {
  let ps: Viva[] = [];
  const mouse = mouseEm(peca, sinal);
  peca.addEventListener(
    "click",
    (e) => {
      const p = ps.find((x) => x.sob);
      if (!noBotao(e) && p !== undefined) aoEscolher(p.id);
    },
    { signal: sinal },
  );

  const pasta = (ctx: CanvasRenderingContext2D, p: Viva, i: number, y: number, frente: number, cereja: string) => {
    const cheio = p.cheio.v > 0.5;
    const cor = p.alerta && !cheio ? cereja : cheio ? TINTA : PAPEL;
    const claro = cor !== PAPEL;
    const borda = claro ? PAPEL : TINTA;
    const x = X + 8 + i * 3;
    const w = 148 - i * 1.5;
    const aba = x + 6 + (i % 3) * 46;
    const pe = frente + 30;
    const g = 7;
    const lado: Ponto[] = [[x + w, y], [x + w + g, y - 4], [x + w + g, pe - 4], [x + w, pe]];
    const cara: Ponto[] = [[x, y], [aba, y], [aba + 5, y - 14], [aba + 43, y - 14], [aba + 48, y], [x + w, y], [x + w, pe], [x, pe]];
    area(ctx, lado, cor);
    traca(ctx, lado, borda, 1.1);
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1;
    for (let k = y + 6; k < pe; k += 6) linha(ctx, x + w + 1, k, x + w + g - 1, k - 3.6);
    ctx.globalAlpha = 1;
    area(ctx, cara, cor);
    traca(ctx, cara, borda);
    ctx.lineWidth = 1;
    ctx.globalAlpha = claro ? 0.5 : 0.3;
    for (let k = x + 7; k < x + w - 2; k += 7) linha(ctx, k, y + 6, k, pe);
    ctx.globalAlpha = 1;
    ctx.lineWidth = 1.2;
    linha(ctx, aba + 11, y - 7, aba + 37, y - 7);
    p.x = x + w + g;
    p.y = y + 8;
  };

  const caixa = (ctx: CanvasRenderingContext2D, y: number, b: number) => {
    const g = 12;
    const x1 = X + LARGURA;
    const lateral: Ponto[] = [[x1, y], [x1 + g, y - 7], [x1 + g, b - 7], [x1, b]];
    const topo: Ponto[] = [[X, y], [X + g, y - 7], [x1 + g, y - 7], [x1, y]];
    area(ctx, lateral, PAPEL);
    traca(ctx, lateral, TINTA);
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.5;
    for (let k = y + 7; k < b; k += 6) linha(ctx, x1 + 1, k, x1 + g - 1, k - 6);
    ctx.globalAlpha = 1;
    area(ctx, topo, PAPEL);
    traca(ctx, topo, TINTA, 1.3);
    area(ctx, [[X, y], [x1, y], [x1, b], [X, b]], TINTA);
    ctx.strokeStyle = PAPEL;
    ctx.globalAlpha = 0.4;
    for (let k = X + 7; k < x1 - 3; k += 7) linha(ctx, k, y + 7, k, b - 7);
    ctx.globalAlpha = 1;
    area(ctx, [[X + 48, y + 22], [X + 120, y + 22], [X + 120, y + 48], [X + 48, y + 48]], PAPEL);
    traca(ctx, [[X + 52, y + 26], [X + 116, y + 26], [X + 116, y + 44], [X + 52, y + 44]], TINTA, 1);
    ctx.fillStyle = TINTA;
    ctx.font = `500 11px ${css("--mono")}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("VAGAS", X + 84, y + 35.5);
    ctx.textAlign = "left";
    area(ctx, [[X + 54, y + 70], [X + 114, y + 70], [X + 108, y + 88], [X + 60, y + 88]], PAPEL);
    ctx.strokeStyle = TINTA;
    for (const k of [75, 79, 83]) linha(ctx, X + 62, y + k, X + 106, y + k);
  };

  tela(tecido(peca), sinal, (ctx, _, H, dt, s) => {
    const n = ps.length;
    const frente = H - 138;
    const passo = Math.min(84, (frente - 64) / Math.max(1, n));
    const prof = n * 3 + 8;
    const alto = n * passo;
    const cereja = css("--sinal");
    ctx.lineJoin = "round";
    traca(ctx, [[X, frente], [X + prof, frente - alto - 4], [X + prof + 146, frente - alto - 4], [X + LARGURA, frente]], TINTA, 1.3);
    area(ctx, [[X, frente], [X + prof, frente - alto - 4], [X + prof, frente - alto + 16], [X, frente + 20]], PAPEL);
    for (const [i, p] of [...ps.entries()].toReversed()) {
      const teto = frente - 6 - (i + 1) * passo;
      mola(p.sobe, dt, 90, 10);
      mola(p.cheio, dt, 60, 11);
      mola(p.cai, dt, 60, 10);
      p.sob = mouse.dentro && mouse.x < 200 && mouse.y > teto && mouse.y < teto + passo;
      p.sobe.alvo = p.sel ? 1 : p.sob ? 0.45 : 0;
      pasta(ctx, p, i, teto + 26 - p.sobe.v * 22 - (1 - p.cai.v) * (H + 40) + (REDUZ ? 0 : Math.sin(s * 1.1 + i * 0.9) * 1.4), frente, cereja);
    }
    peca.style.cursor = ps.some((p) => p.sob) ? "pointer" : "";
    caixa(ctx, frente, H - 14);
    for (const p of espalha([...ps], 34, 18, H - 60)) {
      poeRot(p);
      if (p.cai.v > 0.7) chamada(ctx, p.x + 3, p.y, 194, 206, p.ry);
    }
  });

  return {
    por: (lista, entrada) => {
      ps = lista.map((l) => {
        const antes = entrada ? undefined : ps.find((p) => p.id === l.id);
        const p: Viva = { y: 0, ry: 0, el: null, x: 0, sob: false, sobe: antes?.sobe ?? nova(0), cheio: antes?.cheio ?? nova(0), cai: antes?.cai ?? nova(1), ...l };
        p.cheio.alvo = l.on ? 1 : 0;
        return p;
      });
      rotulos(peca, ps);
    },
  };
}
