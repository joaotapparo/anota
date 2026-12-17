import type { Area, Projeto, Tarefa } from "@anota/shared";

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
