import { flushSync } from "react-dom";
import { REDUZ } from "./efeitos";
import { lerCores } from "./instrumentos/base";

export type Modo = "auto" | "claro" | "escuro";
export type Tema = Exclude<Modo, "auto">;

const CHAVE = "anota.tema";

export const lerModo = (valor: string | null): Modo => (valor === "claro" || valor === "escuro" ? valor : "auto");

export const temaDe = (modo: Modo, sistemaEscuro: boolean): Tema => (modo === "auto" ? (sistemaEscuro ? "escuro" : "claro") : modo);

export function proximoModo(modo: Modo, sistemaEscuro: boolean): Modo {
  const sistema = temaDe("auto", sistemaEscuro);
  if (modo === "auto") return sistema === "escuro" ? "claro" : "escuro";
  if (modo !== sistema) return sistema;
  return "auto";
}

const noite = (): MediaQueryList => window.matchMedia("(prefers-color-scheme: dark)");
let modo: Modo = "auto";
const ouvintes = new Set<() => void>();

export const modoAtual = (): Modo => modo;
export const temaAtual = (): Tema => temaDe(modo, noite().matches);

export function ouvirTema(aoMudar: () => void): () => void {
  ouvintes.add(aoMudar);
  return () => ouvintes.delete(aoMudar);
}

function aplicar(): void {
  document.documentElement.dataset.tema = temaAtual();
  lerCores();
  for (const avisar of ouvintes) avisar();
}

export function iniciarTema(): void {
  modo = lerModo(localStorage.getItem(CHAVE));
  aplicar();
  noite().addEventListener("change", aplicar);
  window.addEventListener("storage", (e) => {
    if (e.key !== CHAVE) return;
    modo = lerModo(e.newValue);
    aplicar();
  });
}

export function alternarTema(origem: Element): void {
  const antes = temaAtual();
  modo = proximoModo(modo, noite().matches);
  if (modo === "auto") localStorage.removeItem(CHAVE);
  else localStorage.setItem(CHAVE, modo);
  const doc = document as Document & { startViewTransition?: (f: () => void) => { ready: Promise<void>; finished: Promise<void> } };
  if (temaAtual() === antes || REDUZ || doc.startViewTransition === undefined) {
    aplicar();
    return;
  }
  const raiz = document.documentElement;
  const r = origem.getBoundingClientRect();
  const x = r.left + r.width / 2;
  const y = r.top + r.height / 2;
  const raio = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  raiz.classList.add("trocando-tema");
  const troca = doc.startViewTransition(() => flushSync(aplicar));
  troca.ready
    .then(() => raiz.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${raio}px at ${x}px ${y}px)`] }, { duration: 750, easing: "cubic-bezier(.7, 0, .2, 1)", pseudoElement: "::view-transition-new(root)" }))
    .catch(() => undefined);
  troca.finished.catch(() => undefined).finally(() => raiz.classList.remove("trocando-tema"));
}
