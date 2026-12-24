import { vencida, type Ajuste, type Categoria, type Lancamento, type Orcamento, type Recorrente, type RegraRecorrente } from "@anota/shared";
import { describe, expect, it } from "vitest";
import { aReceber, centavosDigitados, extrato, inicioDaRegra, metasPerto, mudarMes, quemDeve, resumoDoMes, rotuloDaRegra, rotuloDoDia, saldoDaConta, vencemAmanha } from "./dinheiroVista";

const TS = { created_at: "2026-12-01T12:00:00.000Z", updated_at: "2026-12-01T12:00:00.000Z", deleted_at: null };
const HOJE = "2026-12-24";
let n = 0;

const lanc = (campos: Partial<Lancamento>): Lancamento => ({
  id: `l${++n}`,
  account_id: "conta",
  category_id: null,
  kind: "expense",
  amount_cents: 1000,
  description: "teste",
  notes: "",
  day: HOJE,
  source: "manual",
  recurring_id: null,
  recurring_period: null,
  reimbursable_by: null,
  reimbursed_on: null,
  card_statement: null,
  ...TS,
  ...campos,
});
const categoria = (id: string, sort: number): Categoria => ({ id, name: id, icon: null, color: null, sort, ...TS });
const meta = (category_id: string, monthly_limit_cents: number): Orcamento => ({ id: `m-${category_id}`, category_id, monthly_limit_cents, ...TS });
const mensal = (dia: number): RegraRecorrente => ({ frequency: "monthly", day_of_month: dia, day_of_week: null, month: null });

describe("saldo da conta", () => {
  it("soma receitas, tira despesas, devolve o reembolsado e aplica o ajuste só da própria conta", () => {
    const ajuste: Ajuste = { id: "a", account_id: "conta", day: HOJE, amount_cents: -50, note: "", ...TS };
    const lancamentos = [
      lanc({ kind: "income", amount_cents: 10_000 }),
      lanc({ amount_cents: 2500 }),
      lanc({ amount_cents: 700, reimbursable_by: "empresa", reimbursed_on: HOJE }),
      lanc({ amount_cents: 300, reimbursable_by: "empresa" }),
      lanc({ account_id: "vale", amount_cents: 9999 }),
    ];
    expect(saldoDaConta("conta", lancamentos, [ajuste, { ...ajuste, account_id: "vale" }])).toBe(7150);
  });
});

describe("resumo do mês", () => {
  const lancamentos = [
    lanc({ category_id: "mercado", amount_cents: 12_000 }),
    lanc({ category_id: "lazer", amount_cents: 5000 }),
    lanc({ category_id: "mercado", amount_cents: 99_900, day: "2026-11-30" }),
    lanc({ category_id: "mercado", amount_cents: 800, reimbursable_by: "empresa" }),
    lanc({ kind: "income", amount_cents: 50_000 }),
  ];
  it("ignora outros meses e reembolsáveis, e a categoria estourada não passa do limite no total", () => {
    const r = resumoDoMes("2026-12", lancamentos, [categoria("lazer", 1), categoria("mercado", 0)], [meta("mercado", 10_000), meta("lazer", 10_000)]);
    expect(r).toMatchObject({ entradas: 50_000, saidas: 17_000, aReceber: 800, metasPct: 75 });
    expect(r.categorias.map((c) => [c.categoria.id, c.gasto])).toEqual([["mercado", 12_000], ["lazer", 5000]]);
  });
  it("sem metas não inventa porcentagem", () => {
    expect(resumoDoMes("2026-12", lancamentos, [categoria("mercado", 0)], []).metasPct).toBeNull();
  });
});

describe("extrato", () => {
  it("agrupa por dia, do mais novo para o mais antigo, e filtra por conta", () => {
    const lancamentos = [lanc({ day: "2026-12-20" }), lanc({ day: HOJE }), lanc({ day: HOJE, account_id: "vale" }), lanc({ day: "2026-11-02" })];
    expect(extrato(lancamentos, "2026-12", null).map((d) => [d.dia, d.lancamentos.length])).toEqual([[HOJE, 2], ["2026-12-20", 1]]);
    expect(extrato(lancamentos, "2026-12", "vale")).toHaveLength(1);
  });
});

describe("textos e datas", () => {
  it("lê centavos digitados", () => {
    expect(centavosDigitados("1.234,56")).toBe(123_456);
    expect(centavosDigitados("-10,00", true)).toBe(-1000);
    expect(centavosDigitados("-10,00")).toBe(1000);
    expect(centavosDigitados("R$")).toBeNull();
  });
  it("vira o ano ao mudar de mês", () => {
    expect(mudarMes("2026-12", 1)).toBe("2027-01");
    expect(mudarMes("2026-01", -1)).toBe("2025-12");
  });
  it("nomeia os dias e as regras", () => {
    expect([HOJE, "2026-12-23", "2026-12-25", "2026-12-05"].map((d) => rotuloDoDia(d, HOJE))).toEqual(["hoje", "ontem", "amanhã", "05 dez"]);
    expect(rotuloDaRegra(mensal(5))).toBe("todo mês · dia 5");
    expect(rotuloDaRegra({ frequency: "yearly", day_of_month: 3, day_of_week: null, month: 2 })).toBe("todo ano · 3 fev");
  });
});

describe("início da recorrente nova", () => {
  const regras: RegraRecorrente[] = [mensal(5), { frequency: "weekly", day_of_month: null, day_of_week: 1, month: null }, { frequency: "yearly", day_of_month: 2, day_of_week: null, month: 12 }];
  it("não lança retroativo quando o dia já passou", () => {
    for (const regra of regras) {
      const start_day = inicioDaRegra(regra, HOJE);
      expect(start_day > HOJE).toBe(true);
      expect(vencida({ ...regra, start_day, end_day: null, active: true }, HOJE)).toBeNull();
    }
    expect(inicioDaRegra(mensal(5), HOJE)).toBe("2027-01-01");
    expect(regras[1] !== undefined && inicioDaRegra(regras[1], HOJE)).toBe("2026-12-28");
  });
  it("recriada depois de vencer hoje, só volta a lançar no período seguinte", () => {
    const start_day = inicioDaRegra(mensal(24), "2026-12-25");
    for (const dia of ["2026-12-24", "2026-12-25", "2026-12-31"]) expect(vencida({ ...mensal(24), start_day, end_day: null, active: true }, dia)).toBeNull();
    expect(vencida({ ...mensal(24), start_day, end_day: null, active: true }, "2027-01-24")).not.toBeNull();
  });
  it("começa hoje quando ainda vai vencer", () => {
    expect(inicioDaRegra(mensal(24), HOJE)).toBe(HOJE);
    expect(inicioDaRegra(mensal(31), HOJE)).toBe(HOJE);
  });
});

describe("reembolsos e avisos", () => {
  const regra = (id: string, dia: number, campos: Partial<Recorrente> = {}): Recorrente => ({ id, description: id, amount_cents: 1000, kind: "expense", account_id: "conta", category_id: null, ...mensal(dia), start_day: "2026-01-01", end_day: null, active: true, as_task: false, ...TS, ...campos });

  it("lista o que falta receber e quem costuma dever, do mais recente ao mais antigo", () => {
    const ls = [lanc({ reimbursable_by: "Ana", day: "2026-12-01" }), lanc({ reimbursable_by: "Beto", day: "2026-12-05", reimbursed_on: HOJE }), lanc({ reimbursable_by: "Ana", day: "2026-12-10" }), lanc({})];
    expect(aReceber(ls).map((l) => l.day)).toEqual(["2026-12-10", "2026-12-01"]);
    expect(quemDeve(ls)).toEqual(["Ana", "Beto"]);
  });

  it("avisa metas a partir de 80% e contas que vencem amanhã e ainda não entraram", () => {
    const r = resumoDoMes("2026-12", [lanc({ category_id: "a", amount_cents: 800 }), lanc({ category_id: "b", amount_cents: 799 })], [categoria("a", 0), categoria("b", 1)], [meta("a", 1000), meta("b", 1000)]);
    expect(metasPerto(r).map((g) => g.categoria.id)).toEqual(["a"]);
    const recorrentes = [regra("luz", 25), regra("paga", 25), regra("salário", 25, { kind: "income" }), regra("depois", 26), regra("parada", 25, { active: false })];
    expect(vencemAmanha(recorrentes, [lanc({ recurring_id: "paga", recurring_period: "2026-12" })], HOJE).map((x) => x.id)).toEqual(["luz"]);
  });
});
