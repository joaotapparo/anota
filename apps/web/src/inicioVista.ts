import { DIAS_LONGOS, diaLocal, diaSemana, doIso, somarDias, type Tarefa } from "@anota/shared";
import type { Lancamento } from "@anota/shared";
import { gastoNoDia, valorAssinado, type DiaFuturo } from "./dinheiroVista";
import type { TarefaVista } from "./vista";

export interface DiaDaSemana {
  off: number;
  dia: string;
  numero: number;
  nome: string;
  abertas: number;
  pilha: ("alto" | "on" | "ok")[];
  dinheiro: number;
}

const minutos = (hora: string): number => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5));

export const diaDaTarefa = (t: TarefaVista, offset: number): string | null => (t.tarefa.due_at === null ? null : diaLocal(doIso(t.tarefa.due_at) ?? 0, offset));

export function tarefasDoDia(vivas: readonly TarefaVista[], doDia: readonly TarefaVista[], dia: string, hoje: string, offset: number): TarefaVista[] {
  return dia === hoje ? [...doDia] : dia < hoje ? [] : vivas.filter((t) => !t.feita && diaDaTarefa(t, offset) === dia);
}

export function feitasPorDia(tarefas: readonly Tarefa[], dias: readonly string[], offset: number): number[] {
  const conta = new Map<string, number>();
  for (const t of tarefas) {
    if (t.status !== "done" || t.completed_at === null) continue;
    const d = diaLocal(doIso(t.completed_at) ?? 0, offset);
    conta.set(d, (conta.get(d) ?? 0) + 1);
  }
  return dias.map((d) => conta.get(d) ?? 0);
}

export function semanaDoInicio(dados: { vivas: readonly TarefaVista[]; doDia: readonly TarefaVista[]; tarefas: readonly Tarefa[]; lancamentos: readonly Lancamento[]; serie: readonly DiaFuturo[] }, hoje: string, passo: number, offset: number): DiaDaSemana[] {
  const primeiro = -((diaSemana(hoje) + 6) % 7) + passo * 7;
  const dias = Array.from({ length: 7 }, (_, i) => somarDias(hoje, primeiro + i));
  const feitas = feitasPorDia(dados.tarefas, dias, offset);
  return dias.map((dia, i) => {
    const off = primeiro + i;
    const abertas = tarefasDoDia(dados.vivas, dados.doDia, dia, hoje, offset).filter((t) => !t.feita);
    const pilha = [...abertas.map((t) => (t.classe === "atrasada" ? "alto" : "on")), ...Array.from({ length: feitas[i] ?? 0 }, () => "ok")].slice(0, 7) as DiaDaSemana["pilha"];
    const dinheiro = off > 0 ? (dados.serie.find((d) => d.dia === dia)?.itens ?? []).reduce((s, p) => s + valorAssinado(p.recorrente), 0) : off < 0 ? -gastoNoDia(dados.lancamentos, dia) : 0;
    return { off, dia, numero: Number(dia.slice(8, 10)), nome: DIAS_LONGOS[diaSemana(dia)] ?? "", abertas: abertas.length, pilha, dinheiro };
  });
}

export function candidatas(doDia: readonly TarefaVista[], agoraMin: number): TarefaVista[] {
  const abertas = doDia.filter((t) => !t.feita);
  const comHora = abertas.filter((t) => t.hora !== null && minutos(t.hora) >= agoraMin).toSorted((a, b) => (a.hora ?? "").localeCompare(b.hora ?? ""));
  return [...comHora, ...abertas.filter((t) => !comHora.includes(t))];
}

export function falta(hora: string, agoraMin: number): string {
  const f = minutos(hora) - agoraMin;
  return f <= 0 ? "agora" : `em ${Math.floor(f / 60)}h${String(f % 60).padStart(2, "0")}`;
}

export const fracaoDoDia = (min: number): number => (min - 360) / 960;
export const emMinutos = minutos;
export const tempoCurto = (m: number): string => (m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${m % 60 === 0 ? "" : String(m % 60).padStart(2, "0")}`);
