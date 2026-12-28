import { doIso, idOcorrencia, paraIso, uuidv7, type Area, type Habito, type HabitoCheck, type Projeto, type Registro, type RegistroMeta, type Tarefa } from "@anota/shared";
import { env } from "cloudflare:test";
import { Hono } from "hono";
import { beforeEach, describe, expect, it } from "vitest";
import type { Env } from "./http";
import { rotasSync, SOBREPOSICAO_MS } from "./sync";
import { limparBanco } from "./testes/banco";

interface RespostaPull {
  cursor: string;
  habits: Habito[];
  habit_checks: HabitoCheck[];
  registros: Registro[];
  registro_metas: RegistroMeta[];
  areas: Area[];
  projects: Projeto[];
  tasks: Tarefa[];
}

interface RespostaPush {
  areas: number;
  projects: number;
  tasks: number;
  habits: number;
  habit_checks: number;
  registros: number;
  registro_metas: number;
  criadas: number;
  erro?: string;
}

type Linha = Record<string, string | number | null>;

const app = new Hono<Env>().route("/v1/sync", rotasSync);
const T0 = Date.UTC(2026, 11, 17, 12);

function area(parcial: Partial<Area> = {}): Area {
  return { id: uuidv7(), name: "Saúde", sort: 1, created_at: paraIso(T0), updated_at: paraIso(T0), deleted_at: null, ...parcial };
}

function projeto(parcial: Partial<Projeto> = {}): Projeto {
  return { id: uuidv7(), name: "Exames", area_id: null, notes: "", archived: false, created_at: paraIso(T0), updated_at: paraIso(T0), deleted_at: null, ...parcial };
}

function tarefa(parcial: Partial<Tarefa> = {}): Tarefa {
  return {
    id: uuidv7(),
    title: "Pagar conta",
    notes: "",
    area_id: null,
    project_id: null,
    inbox: true,
    pinned: false,
    due_at: null,
    recurrence: null,
    series_id: null,
    series_idx: null,
    status: "open",
    completed_at: null,
    created_at: paraIso(T0),
    updated_at: paraIso(T0),
    deleted_at: null,
    ...parcial,
  };
}

function recorrenteConcluida(parcial: Partial<Tarefa> = {}): Tarefa {
  const id = uuidv7();
  return tarefa({
    id,
    title: "Revisão semanal",
    status: "done",
    completed_at: paraIso(T0),
    recurrence: "weekly:SUN",
    series_id: id,
    series_idx: 0,
    due_at: "2026-12-20T12:00:00.000Z",
    updated_at: paraIso(T0 + 1000),
    ...parcial,
  });
}

async function pull(consulta = ""): Promise<RespostaPull> {
  const resposta = await app.request(`/v1/sync${consulta}`, {}, env);
  return (await resposta.json()) as RespostaPull;
}

async function push(corpo: unknown, consulta = ""): Promise<{ status: number; corpo: RespostaPush }> {
  const resposta = await app.request(`/v1/sync${consulta}`, { method: "POST", body: JSON.stringify(corpo) }, env);
  return { status: resposta.status, corpo: (await resposta.json()) as RespostaPush };
}

const registro = (tabela: "areas" | "projects" | "tasks" | "registros", id: string) =>
  env.DB.prepare(`SELECT * FROM ${tabela} WHERE id = ?`).bind(id).first<Linha>();

const semRegistro = async (id: string) => (await registro("tasks", id)) === null && (await registro("areas", id)) === null;

describe("pull", () => {
  beforeEach(limparBanco);

  it("sem since devolve tudo, inclusive tombstones e concluídas, com o cursor de sobreposição", async () => {
    const deletada = projeto({ deleted_at: paraIso(T0 + 5000), updated_at: paraIso(T0 + 5000) });
    const concluida = tarefa({ status: "done", completed_at: paraIso(T0) });
    await push({ areas: [area()], projects: [deletada], tasks: [concluida] });

    const corpo = await pull();

    expect(corpo.areas).toHaveLength(1);
    expect(corpo.projects).toHaveLength(1);
    expect(corpo.tasks).toHaveLength(1);
    expect(doIso(corpo.cursor)).not.toBeNull();
    expect(Date.parse(corpo.cursor)).toBeLessThanOrEqual(Date.now() - SOBREPOSICAO_MS);
    expect(Date.parse(corpo.cursor)).toBeGreaterThan(Date.now() - SOBREPOSICAO_MS - 5_000);
  });

  it("com since devolve só o que mudou em diante (>=)", async () => {
    const atual = paraIso(Date.now() - 100_000);
    const antiga = paraIso(Date.now() - 200_000);
    const idAtual = uuidv7();
    const idAntiga = uuidv7();
    await push({ areas: [area({ id: idAtual, updated_at: atual }), area({ id: idAntiga, updated_at: antiga })] });

    expect((await pull()).areas).toHaveLength(2);
    expect((await pull(`?since=${encodeURIComponent(atual)}`)).areas.map((a) => a.id)).toEqual([idAtual]);
    expect((await pull(`?since=${encodeURIComponent(paraIso(Date.parse(atual) + 1))}`)).areas).toEqual([]);
  });

  it("rejeita since inválido", async () => {
    const resposta = await app.request("/v1/sync?since=ontem", {}, env);
    expect(resposta.status).toBe(400);
    expect(await resposta.json()).toEqual({ erro: "consulta_invalida", detalhes: expect.any(Object) });
  });
});

describe("push", () => {
  beforeEach(limparBanco);

  it("insere os registros e conta o que recebeu", async () => {
    const a = area({ name: "Casa" });
    const p = projeto({ name: " Mudança ", archived: true });
    const t = tarefa({ inbox: false });
    const { status, corpo } = await push({ areas: [a], projects: [p], tasks: [t] });

    expect(status).toBe(200);
    expect(corpo).toEqual({ areas: 1, projects: 1, tasks: 1, habits: 0, habit_checks: 0, registros: 0, registro_metas: 0, accounts: 0, categories: 0, transactions: 0, budgets: 0, recurring_transactions: 0, balance_adjustments: 0, shopping_items: 0, task_details: 0, day_plans: 0, career_worlds: 0, career_phases: 0, career_jobs: 0, career_requirements: 0, career_goals: 0, career_targets: 0, career_search: 0, criadas: 0 });
    expect(await registro("areas", a.id)).toMatchObject({ name: "Casa" });
    expect(await registro("projects", p.id)).toMatchObject({ name: "Mudança", archived: 1 });
    expect(await registro("tasks", t.id)).toMatchObject({ title: "Pagar conta" });
  });

  it("aplica LWW por updated_at: só versão mais recente vence", async () => {
    const id = uuidv7();
    const t1 = paraIso(Date.now() - 3000);
    const t2 = paraIso(Date.now() - 2000);
    const t3 = paraIso(Date.now() - 1000);
    const com = (name: string, updated_at: string) => ({ areas: [area({ id, name, updated_at })] });

    await push(com("Primeira", t1));
    await push(com("Segunda", t2));
    expect((await registro("areas", id))?.name).toBe("Segunda");

    await push(com("Atrasada", t1));
    await push(com("Empatada", t2));
    expect((await registro("areas", id))?.name).toBe("Segunda");

    await push(com("Terceira", t3));
    expect((await registro("areas", id))?.name).toBe("Terceira");
  });

  it("é atômico: um item inválido faz rejeitar o lote inteiro sem gravar nada", async () => {
    const a = area();
    const { status, corpo } = await push({ areas: [a], tasks: [tarefa({ title: "   " })] });

    expect(status).toBe(400);
    expect(corpo.erro).toBe("corpo_invalido");
    expect(await semRegistro(a.id)).toBe(true);
  });

  it("lote vazio responde 200 sem executar nada", async () => {
    expect(await push({ areas: [], projects: [], tasks: [] })).toEqual({ status: 200, corpo: { areas: 0, projects: 0, tasks: 0, habits: 0, habit_checks: 0, registros: 0, registro_metas: 0, accounts: 0, categories: 0, transactions: 0, budgets: 0, recurring_transactions: 0, balance_adjustments: 0, shopping_items: 0, task_details: 0, day_plans: 0, career_worlds: 0, career_phases: 0, career_jobs: 0, career_requirements: 0, career_goals: 0, career_targets: 0, career_search: 0, criadas: 0 } });
  });

  it("rejeita parâmetro inválido e lista longa demais", async () => {
    expect((await push({ areas: [], projects: [], tasks: [] }, "?tz=999")).status).toBe(400);
    expect((await push({ areas: [], projects: [], tasks: [] }, "?outro=1")).status).toBe(400);
    expect((await push({ areas: new Array(2001).fill(area()), projects: [], tasks: [] })).status).toBe(400);
  });
});

describe("push de recorrente concluída", () => {
  beforeEach(limparBanco);

  it("gera a próxima ocorrência com o id determinístico a partir do due_at", async () => {
    const t = recorrenteConcluida();
    const { corpo } = await push({ areas: [], projects: [], tasks: [t] });

    expect(corpo.criadas).toBe(1);
    expect(await registro("tasks", idOcorrencia(t.id, 1))).toMatchObject({ title: "Revisão semanal", due_at: "2026-12-27T12:00:00.000Z", series_idx: 1, status: "open" });
  });

  it("não duplica quando a ocorrência já vem no mesmo lote", async () => {
    const t = recorrenteConcluida();
    const proxima = tarefa({ id: idOcorrencia(t.id, 1), title: "Revisão semanal editada offline", recurrence: "weekly:SUN", series_id: t.id, series_idx: 1, due_at: "2026-12-27T12:00:00.000Z" });
    const { corpo } = await push({ areas: [], projects: [], tasks: [t, proxima] });

    expect(corpo.criadas).toBe(0);
    expect(await registro("tasks", proxima.id)).toMatchObject({ title: "Revisão semanal editada offline" });
  });

  it("empurrar de novo não duplica nem conta", async () => {
    const t = recorrenteConcluida();
    await push({ areas: [], projects: [], tasks: [t] });
    const { corpo } = await push({ areas: [], projects: [], tasks: [t] });

    expect(corpo.criadas).toBe(0);
    expect((await registro("tasks", idOcorrencia(t.id, 1)))?.series_idx).toBe(1);
  });

  it("tombstone concluída não gera ocorrência", async () => {
    const t = recorrenteConcluida({ deleted_at: paraIso(T0 + 2000), updated_at: paraIso(T0 + 2000) });
    const { corpo } = await push({ areas: [], projects: [], tasks: [t] });

    expect(corpo.criadas).toBe(0);
    expect(await registro("tasks", idOcorrencia(t.id, 1))).toBeNull();
  });

  it("sem due_at parte do completed_at, no fuso do pedido", async () => {
    const semFuso = recorrenteConcluida({ due_at: null, recurrence: "weekly:MON", completed_at: "2026-12-20T18:30:00.000Z" });
    const comFuso = recorrenteConcluida({ due_at: null, recurrence: "weekly:MON", completed_at: "2026-12-20T18:30:00.000Z" });
    await push({ areas: [], projects: [], tasks: [semFuso] });
    await push({ areas: [], projects: [], tasks: [comFuso] }, "?tz=330");

    expect((await registro("tasks", idOcorrencia(semFuso.id, 1)))?.due_at).toBe("2026-12-21T18:30:00.000Z");
    expect((await registro("tasks", idOcorrencia(comFuso.id, 1)))?.due_at).toBe("2026-12-27T18:30:00.000Z");
  });
});

describe("hábitos no sync", () => {
  beforeEach(limparBanco);

  async function get(): Promise<{ corpo: RespostaPull }> {
    const resposta = await app.request("/v1/sync", {}, env);
    return { corpo: (await resposta.json()) as RespostaPull };
  }
  it("empurra hábito e check e os devolve no pull", async () => {
    const h: Habito = { id: uuidv7(), title: "Lavar louça", notes: "", area_id: null, frequency: "weekly:MON,WED", archived: false, created_at: paraIso(T0), updated_at: paraIso(T0), deleted_at: null };
    const check: HabitoCheck = { id: uuidv7(), habit_id: h.id, day: "2026-12-18", created_at: paraIso(T0), updated_at: paraIso(T0), deleted_at: null };
    const { corpo } = await push({ areas: [], projects: [], tasks: [], habits: [h], habit_checks: [check] });
    expect(corpo).toMatchObject({ habits: 1, habit_checks: 1 });

    const { corpo: pull } = await get();
    expect(pull.habits).toEqual([h]);
    expect(pull.habit_checks).toEqual([check]);

    const apagado: HabitoCheck = { ...check, deleted_at: paraIso(T0 + 1), updated_at: paraIso(T0 + 1) };
    await push({ areas: [], projects: [], tasks: [], habit_checks: [apagado] });
    expect((await get()).corpo.habit_checks).toEqual([apagado]);
  });

  it("recusa dia que não é data real e frequência inválida", async () => {
    const h = habito();
    expect((await push({ areas: [], projects: [], tasks: [], habits: [{ ...h, frequency: "weekly:" }] })).status).toBe(400);
    expect((await push({ areas: [], projects: [], tasks: [], habits: [{ ...h, frequency: "interval:0" }] })).status).toBe(400);
    expect((await push({ areas: [], projects: [], tasks: [], habit_checks: [{ ...checkDe(h), day: "2026-02-30" }] })).status).toBe(400);
    expect((await push({ areas: [], projects: [], tasks: [], habit_checks: [{ ...checkDe(h), day: "18/12/2026" }] })).status).toBe(400);
  });

  it("empurra registros e metas e os devolve no pull; push antigo sem as chaves continua aceito", async () => {
    const r: Registro = { id: uuidv7(), kind: "agua", value: 250.5, unit: "ml", notes: "", day: "2026-12-19", recorded_at: paraIso(T0), created_at: paraIso(T0), updated_at: paraIso(T0), deleted_at: null };
    const soNota: Registro = { ...r, id: uuidv7(), value: null, unit: null, recorded_at: null };
    const meta: RegistroMeta = { id: uuidv7(), kind: "agua", goal: 2000, created_at: paraIso(T0), updated_at: paraIso(T0), deleted_at: null };
    const { corpo } = await push({ areas: [], projects: [], tasks: [], registros: [r, soNota], registro_metas: [meta] });
    expect(corpo).toMatchObject({ registros: 2, registro_metas: 1 });

    const { corpo: lido } = await get();
    expect(lido.registros).toEqual([r, soNota].sort((a, b) => (a.id < b.id ? -1 : 1)));
    expect(lido.registro_metas).toEqual([meta]);

    const apagado: Registro = { ...r, deleted_at: paraIso(T0 + 1), updated_at: paraIso(T0 + 1) };
    await push({ areas: [], projects: [], tasks: [], registros: [apagado] });
    const depois = (await get()).corpo.registros;
    expect(depois).toHaveLength(2);
    expect(depois.find((x) => x.id === r.id)).toEqual(apagado);

    const antigo = await push({ areas: [], projects: [], tasks: [] });
    expect(antigo.status).toBe(200);
    expect(antigo.corpo).toMatchObject({ registros: 0, registro_metas: 0 });
  });

  it("meta com outro id para o mesmo kind atualiza a existente sem derrubar o lote (regressão)", async () => {
    const existente: RegistroMeta = { id: uuidv7(), kind: "agua", goal: 2000, created_at: paraIso(T0), updated_at: paraIso(T0), deleted_at: null };
    await push({ areas: [], projects: [], tasks: [], registro_metas: [existente] });

    const doCelular: RegistroMeta = { id: uuidv7(), kind: "agua", goal: 3000, created_at: paraIso(T0 + 5), updated_at: paraIso(T0 + 5), deleted_at: null };
    const t = tarefa();
    const resposta = await push({ areas: [], projects: [], tasks: [t], registro_metas: [doCelular] });
    expect(resposta.status).toBe(200);
    const lido = (await get()).corpo;
    expect(lido.tasks.map((x) => x.id)).toContain(t.id);
    expect(lido.registro_metas).toEqual([{ ...existente, goal: 3000, updated_at: doCelular.updated_at }]);

    const antiga: RegistroMeta = { ...doCelular, id: uuidv7(), goal: 1000, updated_at: paraIso(T0 + 1) };
    expect((await push({ areas: [], projects: [], tasks: [], registro_metas: [antiga] })).status).toBe(200);
    expect((await get()).corpo.registro_metas[0]?.goal).toBe(3000);
  });

  it("recusa registro inválido sem gravar o lote", async () => {
    const r: Registro = { id: uuidv7(), kind: "agua", value: 250, unit: "ml", notes: "", day: "2026-12-19", recorded_at: null, created_at: paraIso(T0), updated_at: paraIso(T0), deleted_at: null };
    expect((await push({ areas: [], projects: [], tasks: [], registros: [{ ...r, value: -1 }] })).status).toBe(400);
    expect((await push({ areas: [], projects: [], tasks: [], registros: [{ ...r, kind: "peso" }] })).status).toBe(400);
    expect(await registro("registros", r.id)).toBeNull();
  });

  function habito(): Habito {
    return { id: uuidv7(), title: "Lavar roupa", notes: "", area_id: null, frequency: "daily", archived: false, created_at: paraIso(T0), updated_at: paraIso(T0), deleted_at: null };
  }

  function checkDe(h: Habito): HabitoCheck {
    return { id: uuidv7(), habit_id: h.id, day: "2026-12-18", created_at: paraIso(T0), updated_at: paraIso(T0), deleted_at: null };
  }
});
