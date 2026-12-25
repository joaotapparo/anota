import type { Barra } from "./barra";
import { APAGADO, css, linha, ponto, REDUZ, tecido, tela, TINTA, type Ponto } from "./base";
import { estrela, parte } from "./estrela";

export interface OpcoesDaAbertura {
  total: number;
  barra: () => Barra | null;
  aoPartir: () => void;
  aoChegar: () => void;
}

export function abertura(boot: HTMLElement, sinal: AbortSignal, { total, barra, aoPartir, aoChegar }: OpcoesDaAbertura): void {
  const num = boot.querySelector<HTMLElement>(".num27 b"),
    bloco = boot.querySelector<HTMLElement>(".num27"),
    rot = [...boot.querySelectorAll<HTMLElement>(".cham27")],
    T = { fim: REDUZ ? 0.9 : 2.7, voo: REDUZ ? 0 : 0.8 },
    faixa = (t: number, a: number, b: number) => Math.max(0, Math.min(1, (t - a) / (b - a))),
    suave = (x: number) => x * x * (3 - 2 * x),
    freia = (x: number) => 1 - (1 - x) ** 3;
  let t = REDUZ ? 2.5 : 0,
    voo = -1,
    vivo = true,
    girou = 0,
    relogio = 0;
  barra()?.sair();
  const partir = () => {
    if (voo >= 0 || !vivo) return;
    voo = 0;
    boot.classList.add("parte");
    barra()?.chegar();
    aoPartir();
  };
  const pular = (e: Event) => {
    if (e instanceof KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      e.preventDefault();
      e.stopPropagation();
    }
    partir();
  };
  const fim = () => {
    if (!vivo) return;
    vivo = false;
    window.removeEventListener("keydown", pular, true);
    barra()?.pousar(girou);
    aoChegar();
  };
  window.addEventListener("keydown", pular, { capture: true, signal: sinal });
  boot.addEventListener("click", pular, { signal: sinal });
  tela(tecido(boot), sinal, (ctx, W, H, dt) => {
    if (!vivo) return;
    t += REDUZ ? 0 : dt;
    relogio += dt;
    if (relogio > T.fim) partir();
    if (voo >= 0) voo += dt;
    const papel = css("--papel"),
      cereja = css("--sinal"),
      some = voo < 0 ? 1 : 1 - faixa(voo, 0, 0.28),
      v = voo < 0 ? 0 : T.voo ? suave(faixa(voo, 0.04, T.voo)) : 1,
      cx = W * 0.54,
      cy = H * 0.47,
      esc = Math.min(H * 0.4, W * 0.23),
      lado = Math.max(28, Math.min(64, W * 0.04));
    ctx.lineJoin = "round";
    ctx.globalAlpha = some;
    const g = freia(faixa(t, 0, 0.6));
    ctx.strokeStyle = APAGADO;
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 5]);
    linha(ctx, cx, cy - esc * 0.95 * g, cx, cy + esc * 1.12 * g);
    linha(ctx, cx - esc * 0.9 * g, cy, cx + esc * 0.9 * g, cy);
    ctx.setLineDash([]);
    [0.72, 0.8, 1].forEach((r, i) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r * esc, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * suave(faixa(t, 0.05 + i * 0.1, 0.75 + i * 0.1)));
      ctx.stroke();
    });
    const y = H - 40.5,
      p = freia(faixa(t, 0, 2.4));
    ctx.strokeStyle = TINTA;
    linha(ctx, lado, y, lado + (W - lado * 2) * freia(faixa(t, 0, 0.7)), y);
    ponto(ctx, lado + (W - lado * 2) * p, y, 5, cereja);
    const [lx, ly, le] = barra()?.lugar() ?? [cx, cy, 0],
      ry = 0.2 + Math.sin(t * 0.9) * 0.14 + v * Math.PI * 2,
      X = cx + (lx - cx) * v,
      Y = cy + (ly - cy) * v - Math.sin(v * Math.PI) * 26,
      E = esc * (le / esc) ** v;
    const L = T.voo ? { traca: faixa(t, 0.25, 1.15), risca: faixa(t, 0.85, 1.6), enche: faixa(t, 1.15, 1.85) } : {};
    ctx.globalAlpha = 1;
    const pontas = estrela(ctx, X, Y, E, ry, papel, { ...L, n: E > 120 ? 22 : E > 60 ? 14 : 8, grossura: 1.1 + 0.5 * (1 - v) });
    girou = ry - Math.PI * 2;
    ctx.globalAlpha = some;
    ctx.strokeStyle = TINTA;
    ctx.lineWidth = 1;
    const xr = cx + esc * 1.06;
    rot.forEach((r, i) => {
      const f = freia(faixa(t, 1.2 + i * 0.16, 1.6 + i * 0.16)),
        P: Ponto = pontas[i] ?? pontas[0],
        yr = [cy - esc * 0.62, cy, cy + esc * 0.8][i] ?? cy;
      if (voo < 0) {
        parte(ctx, [P, [P[0] + Math.abs(yr - P[1]) * 0.8 + 8, yr], [xr, yr]], f);
        if (f > 0) ponto(ctx, ...P, 2.5, TINTA);
      }
      r.style.left = `${xr + 10}px`;
      r.style.top = `${yr - 8}px`;
      r.classList.toggle("ve", f > 0.7);
    });
    if (num === null || bloco === null) return;
    const bn = num.getBoundingClientRect(),
      f0 = freia(faixa(t, 1.05, 1.45));
    if (voo < 0) {
      parte(ctx, [pontas[3], [pontas[3][0] - Math.abs(cy - pontas[3][1]) * 0.8 - 8, cy], [bn.right + 14, cy]], f0);
      if (f0 > 0) ponto(ctx, ...pontas[3], 2.5, TINTA);
    }
    bloco.style.top = `${cy}px`;
    const c = String(Math.round(total * freia(faixa(t, 0.2, 1.5))));
    if (num.textContent !== c) num.textContent = c;
    ctx.globalAlpha = 1;
    if (voo >= T.voo + 0.02) fim();
  });
}
