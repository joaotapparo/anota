import { useLayoutEffect, useState, type RefObject } from "react";

export const REDUZ = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
export const CURVA = "cubic-bezier(.23, 1, .32, 1)";

const GLIFOS = "█▓▒░<>/\\|=+*#_";
const quadros = new WeakMap<HTMLElement, number>();
const glifo = (): string => GLIFOS[Math.floor(Math.random() * GLIFOS.length)] ?? "█";

export const esperar = (ms: number): Promise<void> => new Promise((resolver) => setTimeout(resolver, REDUZ ? 0 : ms));

export function embaralhar(el: HTMLElement | null, final: string, duracao = 380, forcar = false): void {
  if (el === null) return;
  const quadro = quadros.get(el);
  if (quadro !== undefined) cancelAnimationFrame(quadro);
  let inicial = el.dataset.txt ?? el.textContent ?? "";
  el.dataset.txt = final;
  if (forcar) inicial = final.replace(/./g, glifo).slice(0, final.length);
  if (REDUZ || inicial === final) {
    el.textContent = final;
    return;
  }
  const n = Math.max(inicial.length, final.length);
  const inicio = performance.now();
  const passo = (agora: number) => {
    const p = Math.min(1, (agora - inicio) / duracao);
    let texto = "";
    for (let i = 0; i < n; i += 1) {
      const de = (i / n) * 0.55;
      const ate = de + 0.4;
      texto += p >= ate ? (final[i] ?? "") : p >= de ? glifo() : (inicial[i] ?? glifo());
    }
    el.textContent = texto;
    if (p < 1) quadros.set(el, requestAnimationFrame(passo));
    else {
      el.textContent = final;
      quadros.delete(el);
    }
  };
  quadros.set(el, requestAnimationFrame(passo));
}

export function decifrar(el: HTMLElement, final: string, duracao: number): void {
  if (REDUZ) {
    el.textContent = final;
    return;
  }
  const quadro = quadros.get(el);
  if (quadro !== undefined) cancelAnimationFrame(quadro);
  const inicio = performance.now();
  const passo = (agora: number) => {
    const p = Math.min(1, Math.max(0, (agora - inicio) / duracao));
    const fixos = Math.floor(final.length * (1 - (1 - p) ** 4));
    el.textContent = final.slice(0, fixos) + [...final.slice(fixos)].map((c) => (c === " " ? " " : glifo())).join("");
    if (p < 1) quadros.set(el, requestAnimationFrame(passo));
    else {
      el.textContent = final;
      quadros.delete(el);
    }
  };
  quadros.set(el, requestAnimationFrame(passo));
}

export function useEmbaralhar(ref: RefObject<HTMLElement | null>, texto: string, duracao?: number, forcar?: boolean): void {
  useLayoutEffect(() => {
    embaralhar(ref.current, texto, duracao, forcar);
  }, [ref, texto, duracao, forcar]);
}

export function useAgora(intervalo: number): number {
  const [agora, setAgora] = useState(() => Date.now());
  useLayoutEffect(() => {
    const temporizador = setInterval(() => setAgora(Date.now()), intervalo);
    return () => clearInterval(temporizador);
  }, [intervalo]);
  return agora;
}

export function fotografar(): Map<string, DOMRect> {
  return new Map([...document.querySelectorAll<HTMLElement>(".tarefa")].map((el) => [el.dataset.id ?? "", el.getBoundingClientRect()]));
}

export function aplicarFlip(antes: Map<string, DOMRect> | null): void {
  if (antes === null || REDUZ) return;
  document.querySelectorAll<HTMLElement>(".tarefa").forEach((el) => {
    const a = antes.get(el.dataset.id ?? "");
    if (a === undefined) return;
    const b = el.getBoundingClientRect();
    const dx = a.left - b.left;
    const dy = a.top - b.top;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
    const animacao = el.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: "none" }], { duration: 520, easing: CURVA });
    animacao.onfinish = () => animacao.cancel();
  });
}
