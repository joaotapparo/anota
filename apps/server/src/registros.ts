import type { Area, Habito, HabitoCheck, Projeto, Registro, RegistroMeta, Tarefa } from "@anota/shared";

export interface LinhaArea {
  id: string;
  name: string;
  sort: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface LinhaProjeto {
  id: string;
  name: string;
  area_id: string | null;
  notes: string;
  archived: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface LinhaTarefa {
  id: string;
  title: string;
  notes: string;
  area_id: string | null;
  project_id: string | null;
  inbox: number;
  pinned: number;
  due_at: string | null;
  recurrence: string | null;
  series_id: string | null;
  series_idx: number | null;
  status: "open" | "done";
  completed_at: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export const COLUNAS_AREA = "id, name, sort, created_at, updated_at, deleted_at";
export const COLUNAS_PROJETO = "id, name, area_id, notes, archived, created_at, updated_at, deleted_at";
export const COLUNAS_TAREFA = "id, title, notes, area_id, project_id, inbox, pinned, due_at, recurrence, series_id, series_idx, status, completed_at, created_at, updated_at, deleted_at";

export function areaDeLinha(l: LinhaArea): Area {
  return { id: l.id, name: l.name, sort: l.sort, created_at: l.created_at, updated_at: l.updated_at, deleted_at: l.deleted_at };
}

export function linhaDeArea(a: Area): LinhaArea {
  return { id: a.id, name: a.name, sort: a.sort, created_at: a.created_at, updated_at: a.updated_at, deleted_at: a.deleted_at };
}

export function projetoDeLinha(l: LinhaProjeto): Projeto {
  return {
    id: l.id,
    name: l.name,
    area_id: l.area_id,
    notes: l.notes,
    archived: l.archived !== 0,
    created_at: l.created_at,
    updated_at: l.updated_at,
    deleted_at: l.deleted_at,
  };
}

export function linhaDeProjeto(p: Projeto): LinhaProjeto {
  return {
    id: p.id,
    name: p.name,
    area_id: p.area_id,
    notes: p.notes,
    archived: p.archived ? 1 : 0,
    created_at: p.created_at,
    updated_at: p.updated_at,
    deleted_at: p.deleted_at,
  };
}

export function tarefaDeLinha(l: LinhaTarefa): Tarefa {
  return {
    id: l.id,
    title: l.title,
    notes: l.notes,
    area_id: l.area_id,
    project_id: l.project_id,
    inbox: l.inbox !== 0,
    pinned: l.pinned !== 0,
    due_at: l.due_at,
    recurrence: l.recurrence,
    series_id: l.series_id,
    series_idx: l.series_idx,
    status: l.status,
    completed_at: l.completed_at,
    created_at: l.created_at,
    updated_at: l.updated_at,
    deleted_at: l.deleted_at,
  };
}

export function linhaDeTarefa(t: Tarefa): LinhaTarefa {
  return {
    id: t.id,
    title: t.title,
    notes: t.notes,
    area_id: t.area_id,
    project_id: t.project_id,
    inbox: t.inbox ? 1 : 0,
    pinned: t.pinned ? 1 : 0,
    due_at: t.due_at,
    recurrence: t.recurrence,
    series_id: t.series_id,
    series_idx: t.series_idx,
    status: t.status,
    completed_at: t.completed_at,
    created_at: t.created_at,
    updated_at: t.updated_at,
    deleted_at: t.deleted_at,
  };
}

export interface LinhaGenerica {
  [coluna: string]: string | number | null;
}

export const COLUNAS_HABITO = "id, title, notes, area_id, frequency, archived, created_at, updated_at, deleted_at";
export const COLUNAS_HABITO_CHECK = "id, habit_id, day, created_at, updated_at, deleted_at";

export function habitoDeLinha(l: LinhaGenerica): Habito {
  return {
    id: String(l.id),
    title: String(l.title),
    notes: String(l.notes),
    area_id: (l.area_id ?? null) as string | null,
    frequency: String(l.frequency) as Habito["frequency"],
    archived: l.archived === 1,
    created_at: String(l.created_at),
    updated_at: String(l.updated_at),
    deleted_at: (l.deleted_at ?? null) as string | null,
  };
}

export function linhaDeHabito(h: Habito): LinhaGenerica {
  return { id: h.id, title: h.title, notes: h.notes, area_id: h.area_id, frequency: h.frequency, archived: h.archived ? 1 : 0, created_at: h.created_at, updated_at: h.updated_at, deleted_at: h.deleted_at };
}

export function habitoCheckDeLinha(l: LinhaGenerica): HabitoCheck {
  return {
    id: String(l.id),
    habit_id: String(l.habit_id),
    day: String(l.day),
    created_at: String(l.created_at),
    updated_at: String(l.updated_at),
    deleted_at: (l.deleted_at ?? null) as string | null,
  };
}

export function linhaDeHabitoCheck(c: HabitoCheck): LinhaGenerica {
  return { id: c.id, habit_id: c.habit_id, day: c.day, created_at: c.created_at, updated_at: c.updated_at, deleted_at: c.deleted_at };
}

export const COLUNAS_REGISTRO = "id, kind, value, unit, notes, day, recorded_at, created_at, updated_at, deleted_at";
export const COLUNAS_REGISTRO_META = "id, kind, goal, created_at, updated_at, deleted_at";

export function registroDeLinha(l: LinhaGenerica): Registro {
  return {
    id: String(l.id),
    kind: String(l.kind) as Registro["kind"],
    value: (l.value ?? null) as number | null,
    unit: (l.unit ?? null) as string | null,
    notes: String(l.notes),
    day: String(l.day),
    recorded_at: (l.recorded_at ?? null) as string | null,
    created_at: String(l.created_at),
    updated_at: String(l.updated_at),
    deleted_at: (l.deleted_at ?? null) as string | null,
  };
}

export function linhaDeRegistro(r: Registro): LinhaGenerica {
  return { id: r.id, kind: r.kind, value: r.value, unit: r.unit, notes: r.notes, day: r.day, recorded_at: r.recorded_at, created_at: r.created_at, updated_at: r.updated_at, deleted_at: r.deleted_at };
}

export function registroMetaDeLinha(l: LinhaGenerica): RegistroMeta {
  return {
    id: String(l.id),
    kind: String(l.kind) as RegistroMeta["kind"],
    goal: Number(l.goal),
    created_at: String(l.created_at),
    updated_at: String(l.updated_at),
    deleted_at: (l.deleted_at ?? null) as string | null,
  };
}

export function linhaDeRegistroMeta(m: RegistroMeta): LinhaGenerica {
  return { id: m.id, kind: m.kind, goal: m.goal, created_at: m.created_at, updated_at: m.updated_at, deleted_at: m.deleted_at };
}
