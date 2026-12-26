import { describe, expect, it } from "vitest";
import gastos from "../fixtures/gastos.json";
import { combina, compararMeses, fimDoMes, lerGasto, preverMes, resumirSemana, vencimentosEntre } from "./analises";
import { lerItens } from "./compras";
import type { Lancamento, Recorrente } from "./financas";

const ts = "2026-01-01T00:00:00.000Z";
const regra = (r: Partial<Recorrente>): Recorrente => ({
  id: "r", description: "x", amount_cents: 1000, kind: "expense", account_id: "c", category_id: null, frequency: "monthly", day_of_month: 28, day_of_week: null, month: null,
  start_day: "2026-01-01", end_day: null, active: true, as_task: false, variable: false, created_at: ts, updated_at: ts, deleted_at: null, ...r,
});
const lanc = (l: Partial<Lancamento>): Lancamento => ({
  id: "l", account_id: "c", category_id: null, kind: "expense", amount_cents: 1000, description: "x", notes: "", day: "2026-12-10", source: "manual", recurring_id: null, recurring_period: null,
  reimbursable_by: null, reimbursed_on: null, card_statement: null, created_at: ts, updated_at: ts, deleted_at: null, ...l,
});

describe("previsão", () => {
  it("acha os vencimentos do intervalo, inclusive na virada do mês", () => {
    expect(vencimentosEntre(regra({ day_of_month: 2 }), "2026-12-29", "2027-01-03").map((p) => p.vencimento)).toEqual(["2027-01-02"]);
    expect(vencimentosEntre(regra({ frequency: "weekly", day_of_month: null, day_of_week: 1 }), "2026-12-01", "2026-12-31").map((p) => p.vencimento)).toEqual(["2026-12-07", "2026-12-14", "2026-12-21", "2026-12-28"]);
    expect(vencimentosEntre(regra({ day_of_month: 31 }), "2027-02-01", "2027-02-28").map((p) => p.vencimento)).toEqual(["2027-02-28"]);
    expect(vencimentosEntre(regra({ start_day: "2027-01-01" }), "2026-12-01", "2026-12-31")).toEqual([]);
    expect(vencimentosEntre(regra({ active: false }), "2026-12-01", "2026-12-31")).toEqual([]);
  });

  it("soma o que falta cair até o fim do mês e ignora o que já foi lançado", () => {
    const p = preverMes(
      100000,
      [regra({ id: "a" }), regra({ id: "b", kind: "income", amount_cents: 5000, day_of_month: 30 }), regra({ id: "c", day_of_month: 26 }), regra({ id: "d", day_of_month: 10 }), regra({ id: "e", day_of_month: 10, as_task: true, amount_cents: 700 })],
      [lanc({ recurring_id: "c", recurring_period: "2026-12" })],
      "2026-12-24",
    );
    expect(p.itens.map((i) => i.recorrente.id)).toEqual(["e", "a", "b"]);
    expect(p).toMatchObject({ ate: "2026-12-31", entradas: 5000, saidas: 1700, saldo: 103300 });
  });

  it("fim do mês em ano bissexto", () => {
    expect(fimDoMes("2028-02-10")).toBe("2028-02-29");
  });
});

describe("comparação entre meses", () => {
  it("compara o mês corrente só até o mesmo dia e ordena pela maior mudança", () => {
    const c = compararMeses(
      "2026-12",
      [
        lanc({ category_id: "m", amount_cents: 300 }), lanc({ category_id: "m", amount_cents: 100, day: "2026-11-09" }), lanc({ category_id: "m", amount_cents: 999, day: "2026-11-25" }),
        lanc({ category_id: "z", amount_cents: 1000, day: "2026-11-05" }), lanc({ kind: "income", amount_cents: 9 }), lanc({ reimbursable_by: "alguém" }),
      ],
      "2026-12-24",
    );
    expect(c).toEqual({ atual: 300, anterior: 1100, ateODia: 24, categorias: [{ category_id: "z", atual: 0, anterior: 1000 }, { category_id: "m", atual: 300, anterior: 100 }] });
  });

  it("mês fechado compara inteiro", () => {
    expect(compararMeses("2026-11", [lanc({ day: "2026-10-31" })], "2026-12-24")).toMatchObject({ anterior: 1000, ateODia: null });
  });
});

describe("gasto falado", () => {
  it.each(gastos.casos)("$frase", ({ frase, lido }) => {
    expect(lerGasto(frase, gastos.categorias, gastos.contas, gastos.hoje)).toEqual(lido);
  });
});

describe("resumo da semana", () => {
  it("compara a semana, de segunda até hoje, com os mesmos dias da anterior", () => {
    const tarefa = (completed_at: string) => ({ status: "done" as const, completed_at, deleted_at: null });
    const r = resumirSemana(
      {
        tarefas: [tarefa("2026-12-21T12:00:00.000Z"), tarefa("2026-12-24T12:00:00.000Z"), tarefa("2026-12-15T12:00:00.000Z"), tarefa("2026-12-19T12:00:00.000Z"), tarefa("2026-12-21T01:00:00.000Z")],
        checks: [{ day: "2026-12-22", deleted_at: null }, { day: "2026-12-23", deleted_at: ts }],
        agua: [{ day: "2026-12-21", value: 2000 }, { day: "2026-12-24", value: 1000 }],
        lancamentos: [lanc({ day: "2026-12-24", amount_cents: 500, category_id: "m" }), lanc({ day: "2026-12-16", amount_cents: 900 }), lanc({ day: "2026-12-18", amount_cents: 7 })],
      },
      "2026-12-24",
      -180,
    );
    expect(r).toEqual({
      de: "2026-12-21", ate: "2026-12-24", tarefas: { atual: 2, anterior: 1 }, habitos: { atual: 1, anterior: 0 }, agua: { atual: 750, anterior: 0 }, gastos: { atual: 500, anterior: 900 },
      maiorCategoria: { category_id: "m", total: 500 },
    });
  });
});

describe("busca e lista de compras", () => {
  it("ignora acento, caixa e ordem das palavras", () => {
    expect(combina("Pagar Condomínio de dezembro", "dezembro condominio")).toBe(true);
    expect(combina("Pagar conta", "conta luz")).toBe(false);
    expect(combina("Pagar conta", "  ")).toBe(false);
  });

  it("separa vários itens e a quantidade", () => {
    expect(lerItens("leite, 2 kg de arroz, 1,5l suco\n3x sabão; café")).toEqual([
      { title: "leite", quantity: "" }, { title: "arroz", quantity: "2 kg" }, { title: "suco", quantity: "1,5l" }, { title: "sabão", quantity: "3x" }, { title: "café", quantity: "" },
    ]);
  });
});
