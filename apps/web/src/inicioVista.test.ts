import { describe, expect, it } from "vitest";
import type { Tarefa } from "@anota/shared";
import { candidatas, falta, feitasPorDia, fracaoDoDia, semanaDoInicio, tarefasDoDia, tempoCurto } from "./inicioVista";
import type { TarefaVista } from "./vista";

const HOJE = "2026-12-23";
const v = (id: string, due: string | null, extra: Partial<TarefaVista> = {}): TarefaVista => ({ tarefa: { id, due_at: due, status: "open", completed_at: null } as Tarefa, titulo: id, feita: false, hora: null, classe: "hoje", ...extra }) as TarefaVista;

describe("início", () => {
  it("põe na frente a próxima com hora, e a que passou volta para o fim", () => {
    const dia = [v("sem hora", null), v("passou", null, { hora: "08:00" }), v("tarde", null, { hora: "18:00" }), v("logo", null, { hora: "15:00" }), v("feita", null, { hora: "14:00", feita: true })];
    expect(candidatas(dia, 14 * 60).map((t) => t.titulo)).toEqual(["logo", "tarde", "sem hora", "passou"]);
  });

  it("separa as tarefas pelo dia local e não mostra passado", () => {
    const amanha = v("amanhã", "2026-12-25T02:00:00.000Z");
    expect(tarefasDoDia([amanha], [], "2026-12-24", HOJE, -180)).toEqual([amanha]);
    expect(tarefasDoDia([amanha], [], "2026-12-25", HOJE, -180)).toEqual([]);
    expect(tarefasDoDia([amanha], [], "2026-12-22", HOJE, -180)).toEqual([]);
  });

  it("conta as feitas pelo dia local", () => {
    const feita = { status: "done", completed_at: "2026-12-23T01:00:00.000Z" } as Tarefa;
    expect(feitasPorDia([feita], ["2026-12-22", "2026-12-23"], -180)).toEqual([1, 0]);
  });

  it("monta a semana de segunda a domingo", () => {
    const semana = semanaDoInicio({ vivas: [], doDia: [v("a", null, { classe: "atrasada" }), v("b", null)], tarefas: [], lancamentos: [], serie: [] }, HOJE, 0, -180);
    expect(semana.map((d) => [d.off, d.numero])).toEqual([[-2, 21], [-1, 22], [0, 23], [1, 24], [2, 25], [3, 26], [4, 27]]);
    expect(semana[2]).toMatchObject({ abertas: 2, pilha: ["alto", "on"] });
  });

  it("escreve o tempo", () => {
    expect([tempoCurto(25), tempoCurto(60), tempoCurto(65)]).toEqual(["25 min", "1h", "1h05"]);
    expect([falta("15:00", 14 * 60 + 50), falta("15:00", 901)]).toEqual(["em 0h10", "agora"]);
    expect([fracaoDoDia(360), fracaoDoDia(1320)]).toEqual([0, 1]);
  });
});
