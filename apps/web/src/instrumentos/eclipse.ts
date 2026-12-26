import { css, REDUZ, tecido, tela } from "./base";

export function eclipse(raiz: HTMLElement, sinal: AbortSignal, escuro: () => boolean): void {
  let v = escuro() ? 1 : 0;
  tela(tecido(raiz), sinal, (ctx, W, H, dt) => {
    v += ((escuro() ? 1 : 0) - v) * (REDUZ ? 1 : Math.min(1, dt * 7));
    const tinta = css("--tinta"),
      papel = css("--papel"),
      R = 13,
      x = W / 2,
      y = H / 2;
    const disco = (cx: number, cy: number, r: number) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, 6.3);
    };
    ctx.strokeStyle = tinta;
    ctx.fillStyle = papel;
    disco(x, y, R);
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.55;
    for (let i = 1; i < 6; i++) {
      ctx.beginPath();
      ctx.ellipse(x, y, Math.abs(Math.cos((i * Math.PI) / 6)) * R, R, 0, 0, 6.3);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.save();
    disco(x, y, R);
    ctx.clip();
    disco(x + 9 + (1 - v) * 20, y - 5 * v, R * 1.02);
    ctx.fill();
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.restore();
    ctx.lineWidth = 1.4;
    disco(x, y, R);
    ctx.stroke();
  });
}
