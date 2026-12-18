import type { CSSProperties } from "react";
import { dois } from "./vista";

export type Pele = "carbono" | "sinal" | "navy" | "mare" | "terminal" | "papel";

export const PELES: { nome: Pele; p: string; q: string }[] = [
  { nome: "carbono", p: "#FF5B1C", q: "#0B0B0C" },
  { nome: "sinal", p: "#E4002B", q: "#0B0B0C" },
  { nome: "navy", p: "#4D9FFF", q: "#081426" },
  { nome: "mare", p: "#E4002B", q: "#081426" },
  { nome: "terminal", p: "#B6FF6E", q: "#090E0B" },
  { nome: "papel", p: "#FF5A1F", q: "#F1F0EC" },
];

export type TipoLog = "nova" | "ok" | "voltar" | "mover" | "adiar" | "info" | "perigo";

export const SINAIS: Record<TipoLog, string> = { nova: "+", ok: "✓", voltar: "←", mover: "→", adiar: "→", info: "·", perigo: "×" };

export interface LinhaLog {
  n: number;
  hora: string;
  tipo: TipoLog;
  texto: string;
  desfazer?: () => void;
}

export interface Aviso {
  sinal: string;
  texto: string;
  desfazer?: () => void;
}

export type Estagio = "fazendo" | "glitch" | "feita";

export const anim = (i: number, extra: Record<string, string> = {}): CSSProperties => ({ "--i": i, ...extra }) as CSSProperties;

export const curto = (id: string): string => id.slice(0, 8);

export function hhmmss(d: Date = new Date()): string {
  return `${dois(d.getHours())}:${dois(d.getMinutes())}:${dois(d.getSeconds())}`;
}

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
