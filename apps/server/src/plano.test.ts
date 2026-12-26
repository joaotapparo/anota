import { paraIso, uuidv7, type Detalhe, type PlanoDoDia } from "@anota/shared";
import { env } from "cloudflare:test";
import { beforeEach, describe, expect, test } from "vitest";
import { app } from "./index";
import { limparBanco } from "./testes/banco";

const chamar = (caminho: string, method = "GET", corpo?: unknown) =>
  app.request(caminho, { method, headers: { Authorization: "Bearer token-de-teste", "content-type": "application/json" }, ...(corpo === undefined ? {} : { body: JSON.stringify(corpo) }) }, env);
const CAMPOS = { minutes: 45, kind: "session", place: "any", next_step: "ler o escopo", steps: [{ title: "ligar a máquina", minutes: 5, wait: false }, { title: "batendo", minutes: 50, wait: true }], occurrence: null, step: 0, wait_until: null, postponed: 3, postponed_on: "2026-12-24", hidden_until: null, sessions: 0, bill_id: null, paid_cents: null };

beforeEach(limparBanco);

describe("plano", () => {
  test("grava e lê os detalhes de uma tarefa, com os passos em ordem", async () => {
    const id = uuidv7();
    expect((await chamar(`/v1/plano/detalhes/${id}`, "PUT", CAMPOS)).status).toBe(404);
    await chamar("/v1/tasks", "POST", { id, title: "procurar falhas" });
    const primeiro = await (await chamar(`/v1/plano/detalhes/${id}`, "PUT", CAMPOS)).json<Detalhe>();
    const segundo = await (await chamar(`/v1/plano/detalhes/${id}`, "PUT", { ...CAMPOS, postponed: 0 })).json<Detalhe>();
    expect(segundo.updated_at > primeiro.updated_at).toBe(true);
    expect(await (await chamar("/v1/plano?dia=2026-12-25")).json()).toEqual({ task_details: [segundo], day_plan: null });
    expect(segundo.steps).toEqual(CAMPOS.steps);
  });

  test("guarda um plano por dia, com até 3 tarefas", async () => {
    const ids = [uuidv7(), uuidv7()];
    const um = await (await chamar("/v1/plano/dias/2026-12-25", "PUT", { task_ids: ids, accepted_at: null, closed_at: null })).json<PlanoDoDia>();
    const dois = await (await chamar("/v1/plano/dias/2026-12-25", "PUT", { task_ids: ids.slice(1), accepted_at: paraIso(1), closed_at: null })).json<PlanoDoDia>();
    expect(dois.id).toBe(um.id);
    expect((await (await chamar("/v1/plano?dia=2026-12-25")).json<{ day_plan: PlanoDoDia }>()).day_plan).toEqual(dois);
    expect((await chamar("/v1/plano/dias/2026-12-25", "PUT", { task_ids: [1, 2, 3, 4].map(() => uuidv7()), accepted_at: null, closed_at: null })).status).toBe(400);
    expect((await chamar("/v1/plano/dias/2026-13-01", "PUT", { task_ids: [], accepted_at: null, closed_at: null })).status).toBe(400);
  });

  test("sincroniza e junta dois planos do mesmo dia pelo mais novo", async () => {
    const dia = (t: number, task_ids: string[]): PlanoDoDia => ({ id: uuidv7(), day: "2026-12-25", task_ids, accepted_at: null, closed_at: null, created_at: paraIso(t), updated_at: paraIso(t), deleted_at: null });
    const alvo = uuidv7(), detalhe = { ...CAMPOS, id: alvo, created_at: paraIso(1), updated_at: paraIso(1), deleted_at: null };
    expect((await chamar("/v1/sync", "POST", { day_plans: [dia(1_000, [])], task_details: [detalhe] })).status).toBe(200);
    await chamar("/v1/sync", "POST", { day_plans: [dia(2_000, [alvo])] });
    const pull = await (await chamar("/v1/sync")).json<{ day_plans: PlanoDoDia[]; task_details: Detalhe[] }>();
    expect(pull.day_plans.map((p) => p.task_ids)).toEqual([[alvo]]);
    expect(pull.task_details).toEqual([detalhe]);
  });
});
