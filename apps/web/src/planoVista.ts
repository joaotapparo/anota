import { doIso, inicioDoDiaLocal, lugarDe, minutosDe, MS_DIA, paraIso, type Area, type Detalhe, type DetalhePut, type ItemDoPlano, type Passo, type Projeto, type Tarefa } from "@anota/shared";

const MS_MINUTO = 60_000;

export interface TarefaDoPlano {
  tarefa: Tarefa;
  detalhe: DetalhePut;
  item: ItemDoPlano;
  passo: Passo | null;
  esperaAte: number | null;
  chamada: string;
}

export const idDoDetalhe = (t: Tarefa): string => t.series_id ?? t.id;
export const horaCurta = (m: number): string => `${Math.floor(m / 60)}h${m % 60 === 0 ? "" : String(m % 60).padStart(2, "0")}`;
export const minutosESegundos = (s: number): string => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

const ms = (iso: string | null): number | null => (iso === null ? null : (doIso(iso) ?? null));

export function detalheVivo(d: Detalhe | undefined, t: Tarefa): DetalhePut {
  const occurrence = t.series_id === null ? null : t.id;
  if (d === undefined) {
    return { minutes: null, kind: "do", place: null, next_step: "", steps: [], occurrence, step: 0, wait_until: null, postponed: 0, postponed_on: null, hidden_until: null, sessions: 0, bill_id: null, paid_cents: null };
  }
  const { minutes, kind, place, next_step, steps, step, wait_until, postponed, postponed_on, hidden_until, sessions, bill_id, paid_cents } = d;
  const campos = { minutes, kind, place, next_step, steps, step, wait_until, postponed, postponed_on, hidden_until, sessions, bill_id, paid_cents };
  if (t.series_id !== null && d.occurrence !== t.id) return { ...campos, occurrence, step: 0, wait_until: null, postponed: 0, postponed_on: null, hidden_until: null };
  return { ...campos, occurrence };
}

export const livre = (d: DetalhePut): DetalhePut => ({ ...d, postponed: 0, postponed_on: null, hidden_until: null });

export const adiada = (d: DetalhePut, hoje: string, agora: number, minutos = 0): DetalhePut => ({
  ...d,
  postponed: d.postponed_on === hoje ? d.postponed : d.postponed + 1,
  postponed_on: hoje,
  hidden_until: minutos > 0 ? paraIso(agora + minutos * MS_MINUTO) : d.hidden_until,
});

export function avancar(d: DetalhePut, agora: number): { detalhe: DetalhePut; acabou: boolean } {
  const base = d.steps[d.step]?.wait === true ? d.step + 1 : d.step;
  const step = Math.min(d.steps.length, base + 1);
  const seguinte = d.steps[step];
  return { detalhe: { ...livre(d), step, wait_until: seguinte?.wait === true ? paraIso(agora + seguinte.minutes * MS_MINUTO) : null }, acabou: step >= d.steps.length };
}

export function montar(t: Tarefa, guardado: Detalhe | undefined, area: string | null, agora: number, offset: number): TarefaDoPlano | null {
  const d = detalheVivo(guardado, t);
  const hoje = inicioDoDiaLocal(agora, offset);
  const due = ms(t.due_at);
  const dia = due === null ? null : inicioDoDiaLocal(due, offset);
  if (dia !== null && dia > hoje) return null;
  let passo = d.steps[d.step] ?? null;
  let esperaAte: number | null = null;
  let pronta = false;
  if (passo?.wait === true) {
    const fim = ms(d.wait_until) ?? agora;
    if (fim > agora) esperaAte = fim;
    else {
      passo = d.steps[d.step + 1] ?? null;
      pronta = true;
    }
  }
  const item: ItemDoPlano = {
    id: t.id,
    minutes: esperaAte === null ? minutosDe(d, passo) : 1,
    place: lugarDe(d, area),
    atraso: dia === null ? null : Math.round((hoje - dia) / MS_DIA),
    hora: due !== null && dia === hoje && due !== dia ? Math.floor((due - dia) / MS_MINUTO) : null,
    fixada: t.pinned,
    repete: t.recurrence !== null,
    adiada: d.postponed,
    idade: Math.max(0, Math.floor((agora - (ms(t.created_at) ?? agora)) / MS_DIA)),
    escondida: esperaAte !== null || (ms(d.hidden_until) ?? 0) > agora,
    pronta,
  };
  return { tarefa: t, detalhe: d, item, passo, esperaAte, chamada: passo?.title ?? d.next_step };
}

export function montarTodas(e: { tasks: Tarefa[]; areas: Area[]; projects: Projeto[]; task_details: Detalhe[] }, agora: number, offset: number): TarefaDoPlano[] {
  const detalhes = new Map(e.task_details.map((d) => [d.id, d]));
  const areas = new Map(e.areas.map((a) => [a.id, a.name]));
  const projetos = new Map(e.projects.map((p) => [p.id, p.area_id]));
  return e.tasks.flatMap((t) => {
    if (t.deleted_at !== null || t.status === "done") return [];
    const area = t.area_id ?? (t.project_id === null ? null : (projetos.get(t.project_id) ?? null));
    return montar(t, detalhes.get(idDoDetalhe(t)), area === null ? null : (areas.get(area) ?? null), agora, offset) ?? [];
  });
}

export function motivos(t: TarefaDoPlano): string[] {
  const a = t.item.atraso;
  return [
    ...(t.item.pronta ? ["A espera acabou"] : []),
    ...(a === null ? [] : [a === 0 ? "É para hoje" : a === 1 ? "Era para ontem" : `Atrasada ${a} dias`]),
    ...(t.detalhe.postponed > 1 ? [`Adiada ${t.detalhe.postponed} vezes`] : []),
    `Leva ${t.item.minutes} min`,
  ];
}
