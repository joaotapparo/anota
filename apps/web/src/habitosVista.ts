import { cabeNoDia, lerFrequencia, rotuloFrequencia, serieDe, textoFrequencia, type FrequenciaHabito, type Habito } from "@anota/shared";

export interface HabitoVista {
  habito: Habito;
  frequencia: FrequenciaHabito;
  rotulo: string;
  feita: boolean;
  cabe: boolean;
  serie: number;
}

type ChecksDe = (id: string) => readonly string[];

const SEM: readonly string[] = [];

export function vistaDeHabito(habito: Habito, dia: string, checks: readonly string[]): HabitoVista {
  const frequencia = lerFrequencia(habito.frequency);
  return {
    habito,
    frequencia,
    rotulo: rotuloFrequencia(frequencia),
    feita: checks.includes(dia),
    cabe: !habito.archived && cabeNoDia(frequencia, dia, checks),
    serie: serieDe(frequencia, dia, checks),
  };
}

export function vistasDeHabitos(habitos: readonly Habito[], dia: string, checksDe: ChecksDe = () => SEM): HabitoVista[] {
  return habitos
    .map((h) => vistaDeHabito(h, dia, checksDe(h.id)))
    .toSorted((a, b) => a.habito.created_at.localeCompare(b.habito.created_at) || a.habito.id.localeCompare(b.habito.id))
    .toSorted((a, b) => Number(b.cabe) - Number(a.cabe));
}

export const HORA_DO_RISCO = 1080;

export function emRisco(vistas: readonly HabitoVista[], agoraMin: number): HabitoVista | null {
  if (agoraMin < HORA_DO_RISCO) return null;
  return vistas.filter((v) => v.cabe && !v.feita && v.serie > 0).toSorted((a, b) => b.serie - a.serie)[0] ?? null;
}

export const numeroDoIntervalo = (texto: string): number | null => (/^\d{1,3}$/.test(texto) ? Math.max(2, Math.min(999, Number(texto))) : null);

export function frequenciaDoDia(f: FrequenciaHabito, escolhido: number): { frequency: string; rotulo: string } {
  const dias = f.tipo === "semanal" ? f.dias : [];
  const novo = dias.includes(escolhido) ? dias.filter((x) => x !== escolhido) : [...dias, escolhido].sort((a, b) => a - b);
  const nova: FrequenciaHabito = novo.length > 0 ? { tipo: "semanal", dias: novo } : { tipo: "diaria" };
  return { frequency: textoFrequencia(nova), rotulo: rotuloFrequencia(nova) };
}
