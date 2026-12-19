import { cabeNoDia, diaSemana, lerFrequencia, rotuloFrequencia, serieDe, somarDias, textoFrequencia, DIAS_CURTOS, DIAS_LONGOS, type FrequenciaHabito, type Habito } from "@anota/shared";

export type Modulo = "tarefas" | "habitos";

export interface HabitoVista {
  habito: Habito;
  frequencia: FrequenciaHabito;
  rotulo: string;
  feita: boolean;
  cabe: boolean;
  serie: number;
}

export type GrupoHabito = [nome: string, vistas: HabitoVista[], tipo: "hoje" | "fora" | "arquivados"];

export interface CelulaSemana {
  desloc: number;
  dia: string;
  nome: string;
  numero: number;
  feitos: number;
  devidos: number;
  futuro: boolean;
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

export const nomeDoDia = (dia: string): string => `${DIAS_LONGOS[diaSemana(dia)] ?? ""} ${dia.slice(8)}.${dia.slice(5, 7)}`;

export function gruposDeHabitos(vistas: readonly HabitoVista[], dia: string, hoje: string): GrupoHabito[] {
  const ativos = vistas.filter((v) => !v.habito.archived);
  const grupos: GrupoHabito[] = [
    [dia === hoje ? "de hoje" : nomeDoDia(dia), ativos.filter((v) => v.cabe), "hoje"],
    ["fora do dia", ativos.filter((v) => !v.cabe), "fora"],
    ["arquivados", vistas.filter((v) => v.habito.archived), "arquivados"],
  ];
  return grupos.filter((g) => g[1].length > 0);
}

export function semanaDeHabitos(habitos: readonly Habito[], hoje: string, checksDe: ChecksDe = () => SEM): CelulaSemana[] {
  const ativos = habitos.filter((h) => !h.archived).map((h) => ({ id: h.id, f: lerFrequencia(h.frequency) }));
  const segunda = -((diaSemana(hoje) + 6) % 7);
  return Array.from({ length: 7 }, (_, k) => {
    const desloc = segunda + k;
    const dia = somarDias(hoje, desloc);
    const devidos = ativos.filter((h) => cabeNoDia(h.f, dia, checksDe(h.id)));
    return {
      desloc,
      dia,
      nome: DIAS_CURTOS[diaSemana(dia)] ?? "",
      numero: Number(dia.slice(8)),
      feitos: devidos.filter((h) => checksDe(h.id).includes(dia)).length,
      devidos: devidos.length,
      futuro: desloc > 0,
    };
  });
}

export const tituloDeHabitos = (dia: string, hoje: string): string => (dia === hoje ? "hábitos" : nomeDoDia(dia));

export const tituloDeCaptura = (bruto: string): string => bruto.replace(/^(?:anota|>)\s+/i, "").replace(/^["“”']+|["“”']+$/g, "").trim();

export const numeroDoIntervalo = (texto: string): number | null => (/^\d{1,3}$/.test(texto) ? Math.max(2, Math.min(999, Number(texto))) : null);

export function frequenciaDoDia(f: FrequenciaHabito, escolhido: number): { frequency: string; rotulo: string } {
  const dias = f.tipo === "semanal" ? f.dias : [];
  const novo = dias.includes(escolhido) ? dias.filter((x) => x !== escolhido) : [...dias, escolhido].sort((a, b) => a - b);
  const nova: FrequenciaHabito = novo.length > 0 ? { tipo: "semanal", dias: novo } : { tipo: "diaria" };
  return { frequency: textoFrequencia(nova), rotulo: rotuloFrequencia(nova) };
}
