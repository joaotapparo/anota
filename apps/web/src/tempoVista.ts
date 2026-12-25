import { MESES } from "./vista";

export const mesCurto = (dia: string): string => (MESES[Number(dia.slice(5, 7)) - 1] ?? "").slice(0, 3);

export function rotuloDoCronometro(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}
