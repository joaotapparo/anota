import type { Detalhe, Tarefa } from "@anota/shared";
import { describe, expect, it } from "vitest";
import { adiada, avancar, detalheVivo, montar } from "./planoVista";

const AGORA = Date.parse("2026-12-18T18:00:00-03:00");
const ID = "01a283df-9e00-7000-8000-000000000001";
const tarefa = (x: Partial<Tarefa> = {}): Tarefa => ({
  id: ID, title: "lavar a roupa", notes: "", area_id: null, project_id: null, inbox: true, pinned: false, due_at: "2026-12-18T03:00:00.000Z", recurrence: null, series_id: null, series_idx: null,
  status: "open", completed_at: null, created_at: "2026-12-18T12:00:00.000Z", updated_at: "2026-12-18T12:00:00.000Z", deleted_at: null, ...x,
});
const steps = [{ title: "Ligar", minutes: 5, wait: false }, { title: "Batendo", minutes: 50, wait: true }, { title: "Estender", minutes: 10, wait: false }];
const guardar = (t: Tarefa, d: Partial<Detalhe>): Detalhe => ({ ...detalheVivo(undefined, t), id: t.series_id ?? t.id, created_at: t.created_at, updated_at: t.updated_at, deleted_at: null, ...d });

describe("plano no web", () => {
  it("a rotina liga, espera e volta pronta para o último passo", () => {
    const t = tarefa();
    const um = avancar({ ...detalheVivo(undefined, t), steps }, AGORA);
    expect(um.acabou).toBe(false);
    expect(montar(t, guardar(t, um.detalhe), null, AGORA, -180)).toMatchObject({ esperaAte: AGORA + 50 * 60_000, item: { escondida: true } });
    expect(montar(t, guardar(t, um.detalhe), null, AGORA + 51 * 60_000, -180)).toMatchObject({ chamada: "Estender", item: { pronta: true, minutes: 10 } });
    expect(avancar(um.detalhe, AGORA).acabou).toBe(true);
  });

  it("a próxima ocorrência guarda os passos e zera o andamento", () => {
    const t = tarefa({ series_id: ID, series_idx: 1, id: "01a283df-9e00-7000-8000-000000000002", recurrence: "weekly:FRI" });
    expect(detalheVivo(guardar(t, { steps, step: 2, postponed: 3, occurrence: ID }), t)).toMatchObject({ steps, step: 0, postponed: 0, occurrence: t.id });
  });

  it("adiar conta uma vez por dia, e tarefa futura fica fora", () => {
    const d = adiada(adiada(detalheVivo(undefined, tarefa()), "2026-12-18", AGORA, 180), "2026-12-18", AGORA, 180);
    expect(d.postponed).toBe(1);
    expect(montar(tarefa({ due_at: "2026-12-20T03:00:00.000Z" }), undefined, null, AGORA, -180)).toBeNull();
    expect(montar(tarefa({ due_at: "2026-12-18T21:30:00.000Z" }), undefined, "Trabalho", AGORA, -180)?.item).toMatchObject({ hora: 1110, place: "work", atraso: 0 });
  });
});
