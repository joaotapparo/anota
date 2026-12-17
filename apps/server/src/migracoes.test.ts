import { env } from "cloudflare:test";
import { expect, it } from "vitest";

import { limparBanco } from "./testes/banco";

type AreaLinha = { id: string; name: string; sort: number };

type ProjetoLinha = {
  id: string;
  name: string;
  area_id: string | null;
  notes: string;
  archived: number;
};

type TarefaLinha = {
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
  status: string;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

const TS = "2026-12-17T12:00:00.000Z";

const SQL_INSERT_TAREFA =
  "INSERT INTO tasks (id, title, recurrence, series_id, series_idx, status, completed_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)";

function tarefa(valores: {
  id: string;
  title?: string;
  recurrence?: string | null;
  series_id?: string | null;
  series_idx?: number | null;
  status?: string;
  completed_at?: string | null;
}) {
  return env.DB.prepare(SQL_INSERT_TAREFA).bind(
    valores.id,
    valores.title ?? "Tarefa de teste",
    valores.recurrence ?? null,
    valores.series_id ?? null,
    valores.series_idx ?? null,
    valores.status ?? "open",
    valores.completed_at ?? null,
    TS,
    TS,
  );
}

async function contar(tabela: "tasks" | "projects" | "areas"): Promise<number> {
  const linha = await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${tabela}`).first<{ n: number }>();
  return linha?.n ?? 0;
}

it("tem o seed de áreas na ordem de sort", async () => {
  const { results } = await env.DB.prepare("SELECT id, name, sort FROM areas ORDER BY sort").all<AreaLinha>();

  expect(results).toEqual([
    { id: "01a283df-9e00-7000-8000-000000000001", name: "Trabalho", sort: 1 },
    { id: "01a283df-9e00-7000-8000-000000000002", name: "Pessoal", sort: 2 },
    { id: "01a283df-9e00-7000-8000-000000000003", name: "Compras", sort: 3 },
    { id: "01a283df-9e00-7000-8000-000000000004", name: "Aprendizado", sort: 4 },
  ]);
});

it("tem o seed do projeto Metas 2026", async () => {
  const { results } = await env.DB.prepare("SELECT id, name, area_id, notes, archived FROM projects").all<ProjetoLinha>();

  expect(results).toEqual([
    { id: "01a283df-9e00-7000-8000-000000000005", name: "Metas 2026", area_id: null, notes: "", archived: 0 },
  ]);
});

it("tem o seed da tarefa Revisão semanal", async () => {
  const { results } = await env.DB.prepare(
    "SELECT id, title, notes, area_id, project_id, inbox, pinned, due_at, recurrence, series_id, series_idx, status, completed_at, created_at, updated_at, deleted_at FROM tasks",
  ).all<TarefaLinha>();

  expect(results).toEqual([
    {
      id: "01a283df-9e00-7000-8000-000000000006",
      title: "Revisão semanal",
      notes: "",
      area_id: null,
      project_id: null,
      inbox: 0,
      pinned: 0,
      due_at: "2026-12-20T12:00:00.000Z",
      recurrence: "weekly:SUN",
      series_id: "01a283df-9e00-7000-8000-000000000006",
      series_idx: 0,
      status: "open",
      completed_at: null,
      created_at: TS,
      updated_at: TS,
      deleted_at: null,
    },
  ]);
});

it("índice único parcial rejeita ocorrência repetida e aceita as demais", async () => {
  await expect(
    tarefa({
      id: "02a283df-9e00-7000-8000-000000000001",
      title: "Duplicada da série",
      recurrence: "weekly:SUN",
      series_id: "01a283df-9e00-7000-8000-000000000006",
      series_idx: 0,
    }).run(),
  ).rejects.toThrow();

  await env.DB.batch([
    tarefa({ id: "02a283df-9e00-7000-8000-000000000002", title: "Solta um" }),
    tarefa({ id: "02a283df-9e00-7000-8000-000000000003", title: "Solta dois" }),
    tarefa({
      id: "02a283df-9e00-7000-8000-000000000004",
      title: "Próxima ocorrência",
      recurrence: "weekly:SUN",
      series_id: "01a283df-9e00-7000-8000-000000000006",
      series_idx: 1,
    }),
  ]);

  const { results } = await env.DB.prepare(
    "SELECT series_idx FROM tasks WHERE series_id = ? ORDER BY series_idx",
  )
    .bind("01a283df-9e00-7000-8000-000000000006")
    .all<{ series_idx: number }>();

  expect(results).toEqual([{ series_idx: 0 }, { series_idx: 1 }]);
});

it("restrições de status, completed_at e série rejeitam valores inválidos", async () => {
  await expect(tarefa({ id: "02a283df-9e00-7000-8000-000000000005", status: "cancelled" }).run()).rejects.toThrow();
  await expect(tarefa({ id: "02a283df-9e00-7000-8000-000000000006", status: "done" }).run()).rejects.toThrow();
  await expect(tarefa({ id: "02a283df-9e00-7000-8000-000000000007", completed_at: TS }).run()).rejects.toThrow();
  await expect(tarefa({ id: "02a283df-9e00-7000-8000-000000000008", recurrence: "daily" }).run()).rejects.toThrow();
  await expect(
    tarefa({ id: "02a283df-9e00-7000-8000-000000000009", series_id: "serie-sem-recorrencia", series_idx: 0 }).run(),
  ).rejects.toThrow();
});

it("toda tabela tem as colunas updated_at e deleted_at", async () => {
  for (const tabela of ["areas", "projects", "tasks"] as const) {
    const { results } = await env.DB.prepare(`PRAGMA table_info(${tabela})`).all<{ name: string }>();
    const colunas = results.map((coluna) => coluna.name);

    expect(colunas).toContain("updated_at");
    expect(colunas).toContain("deleted_at");
  }
});

it("limparBanco deixa as três tabelas vazias", async () => {
  expect(await contar("areas")).toBeGreaterThan(0);
  expect(await contar("projects")).toBeGreaterThan(0);
  expect(await contar("tasks")).toBeGreaterThan(0);

  await limparBanco();

  expect(await contar("areas")).toBe(0);
  expect(await contar("projects")).toBe(0);
  expect(await contar("tasks")).toBe(0);
});
