import { desenharAmpulheta } from "./ampulheta";
import { REDUZ, tecido, tela } from "./base";
import { desenharTomate, horta } from "./tomate";

export interface Momento {
  areia: number | null;
  correndo: boolean;
  focos: number;
}

const TROCA = 0.9;

export function pomodoro(raiz: HTMLElement, sinal: AbortSignal, momento: () => Momento): void {
  const janela = raiz.closest("dialog") ?? raiz;
  const crescer = horta(() => momento().focos);
  let areia = momento().areia ?? 1;
  let troca = momento().areia === null ? 0 : 1;
  tela(tecido(raiz), sinal, (ctx, W, H, dt, s) => {
    const m = momento();
    if (m.areia !== null) areia = m.areia;
    const alvo = m.areia === null ? 0 : 1;
    troca = REDUZ ? alvo : alvo > troca ? Math.min(1, troca + dt / TROCA) : Math.max(0, troca - dt / TROCA);
    const { giro, cheios } = crescer(dt);
    const estilo = getComputedStyle(janela);
    const tinta = { cheio: estilo.color, fundo: estilo.backgroundColor };
    const naAmpulheta = troca > 0.35;
    const t = naAmpulheta ? (troca - 0.35) / 0.65 : 1 - troca / 0.35;
    const abre = 1 - (1 - t) ** 3;
    ctx.save();
    ctx.translate(W / 2, H / 2);
    if (naAmpulheta) ctx.rotate((1 - abre) * Math.PI);
    ctx.scale(abre, abre);
    if (naAmpulheta) desenharAmpulheta(ctx, 0, 0, Math.min(W * 0.72, H * 0.45), areia, m.correndo, s, tinta);
    else desenharTomate(ctx, 0, H * 0.05, Math.min(W * 0.46, H * 0.42), giro, cheios, tinta);
    ctx.restore();
  });
}
