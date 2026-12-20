import { doIso, partesLocais, somarDias, type Registro, type RegistroMeta } from "@anota/shared";

export const META_PADRAO_ML = 2000;
export const COPO_ML = 250;

export interface Gole {
  id: string;
  ml: number;
  hora: string;
  minuto: number;
}

const ms = (r: Registro): number => doIso(r.recorded_at ?? r.created_at) ?? 0;

export function registrosDoDia(registros: readonly Registro[], dia: string): Registro[] {
  return registros.filter((r) => r.kind === "agua" && r.deleted_at === null && r.day === dia).toSorted((a, b) => ms(a) - ms(b) || a.id.localeCompare(b.id));
}

export const totalMl = (registros: readonly Registro[]): number => registros.reduce((s, r) => s + (r.value ?? 0), 0);

export function metaMl(metas: readonly RegistroMeta[]): number {
  return metas.find((m) => m.kind === "agua" && m.deleted_at === null)?.goal ?? META_PADRAO_ML;
}

export function goles(registros: readonly Registro[], offset: number): Gole[] {
  return registros.map((r) => {
    const p = partesLocais(ms(r), offset);
    return { id: r.id, ml: r.value ?? 0, hora: `${String(p.hora).padStart(2, "0")}:${String(p.minuto).padStart(2, "0")}`, minuto: p.hora * 60 + p.minuto };
  });
}

export function porHora(registros: readonly Registro[], offset: number): number[] {
  const horas = Array.from({ length: 24 }, () => 0);
  for (const g of goles(registros, offset)) horas[Math.floor(g.minuto / 60)] = (horas[Math.floor(g.minuto / 60)] ?? 0) + g.ml;
  return horas;
}

export function serieDeAgua(registros: readonly Registro[], hoje: string, meta: number): number {
  const totais = new Map<string, number>();
  for (const r of registros) if (r.kind === "agua" && r.deleted_at === null) totais.set(r.day, (totais.get(r.day) ?? 0) + (r.value ?? 0));
  const bateu = (dia: string): boolean => (totais.get(dia) ?? 0) >= meta;
  let dia = bateu(hoje) ? hoje : somarDias(hoje, -1);
  let n = 0;
  while (bateu(dia)) {
    n += 1;
    dia = somarDias(dia, -1);
  }
  return n;
}

export const litros = (ml: number): string => (ml / 1000).toFixed(2).replace(".", ",");
