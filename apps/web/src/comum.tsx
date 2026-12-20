import type { CSSProperties } from "react";

export interface Aviso {
  sinal: string;
  texto: string;
  desfazer?: () => void;
}

export type Estagio = "fazendo" | "glitch" | "feita";

export const anim = (i: number, extra: Record<string, string> = {}): CSSProperties => ({ "--i": i, ...extra }) as CSSProperties;

export const curto = (id: string): string => id.slice(0, 8);

export function Icones() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
      <symbol id="i-check" viewBox="0 0 12 12">
        <path d="M2.5 6.5l2.5 2.5L9.5 3.5" />
      </symbol>
      <symbol id="i-repete" viewBox="0 0 12 12">
        <path d="M2 4.5h6.5L6.5 2.5M10 7.5H3.5l2 2" />
      </symbol>
      <symbol id="i-nota" viewBox="0 0 12 12">
        <path d="M2.5 2.5h7v7h-7z" />
        <path d="M4 5h4M4 7h2.5" />
      </symbol>
      <symbol id="i-voltar" viewBox="0 0 12 12">
        <path d="M5 2.5L2.5 5 5 7.5" />
        <path d="M2.5 5H8a2 2 0 0 1 0 4H5" />
      </symbol>
    </svg>
  );
}
