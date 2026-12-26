import { vencida, type Ajuste, type Categoria, type ItemCompra, type Lancamento, type Orcamento, type Recorrente, type RegraRecorrente } from "@anota/shared";
import { describe, expect, it } from "vitest";
import { aReceber, centavosDigitados, contaVariavel, costuma, custoMensal, diaNoMes, haQuantosDias, diasDoMes, extrato, futuro, gastosPorMes, inicioDaRegra, livreAte, metasPerto, mudarMes, quemDeve, resumoDoMes, rotuloDaRegra, rotuloDoDia, saldoDaConta, vencemAmanha } from "./dinheiroVista";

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
  const regra = (id: string, dia: number, campos: Partial<Recorrente> = {}): Recorrente => ({ id, description: id, amount_cents: 1000, kind: "expense", account_id: "conta", category_id: null, ...mensal(dia), start_day: "2026-01-01", end_day: null, active: true, as_task: false, variable: false, ...TS, ...campos });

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

describe("previsão de 36 dias", () => {
  const regra = (id: string, dia: number, kind: "income" | "expense", amount_cents: number, extra: Partial<Recorrente> = {}): Recorrente => ({
    ...mensal(dia),
    id,
    account_id: "conta",
    category_id: null,
    kind,
    amount_cents,
    description: id,
    start_day: "2026-01-01",
    end_day: null,
    active: true,
    as_task: false,
    variable: false,
    ...TS,
    ...extra,
  });
  const regras = [regra("aluguel", 28, "expense", 70_000), regra("salario", 5, "income", 200_000), regra("luz", 10, "expense", 20_000, { as_task: true }), regra("parada", 26, "expense", 1, { active: false })];

  it("soma dia a dia, põe a conta atrasada em hoje e pula a que já foi lançada", () => {
    const serie = futuro(100_000, regras, [], HOJE);
    expect(serie).toHaveLength(36);
    expect(serie[0]).toMatchObject({ dia: HOJE, saldo: 80_000 });
    expect(serie[4]).toMatchObject({ dia: "2026-12-28", saldo: 10_000 });
    expect(serie[12]).toMatchObject({ dia: "2027-01-05", saldo: 210_000 });
    const paga = lanc({ recurring_id: "luz", recurring_period: serie[0]?.itens[0]?.periodo ?? "" });
    expect(futuro(100_000, regras, [paga], HOJE)[0]?.saldo).toBe(100_000);
  });

  it("o livre é o menor saldo antes da próxima entrada", () => {
    expect(livreAte(futuro(100_000, regras, [], HOJE))).toEqual({ valor: 10_000, dia: "2027-01-05", dias: 12 });
    expect(livreAte(futuro(5000, [], [], HOJE))).toEqual({ valor: 5000, dia: "2027-01-28", dias: 35 });
    expect(livreAte(futuro(50_000, regras, [], HOJE)).valor).toBeLessThan(0);
  });

  it("descreve cada dia do mês, no passado e no futuro", () => {
    const dias = diasDoMes("2026-12", [lanc({ amount_cents: 4590 }), lanc({ day: "2026-12-20", kind: "income", amount_cents: 9000 })], futuro(100_000, regras, [], HOJE), HOJE);
    expect(dias).toHaveLength(31);
    expect(dias[23]).toMatchObject({ tipo: "hoje", rot: "−46" });
    expect(dias[19]).toMatchObject({ tipo: "entra", rot: "+90" });
    expect(dias[27]).toMatchObject({ tipo: "vem", rot: "−700" });
    expect(dias[0]).toMatchObject({ tipo: "nada", rot: "" });
  });

  it("gastos por mês ignoram entradas e o que alguém devolve", () => {
    const ls = [lanc({ amount_cents: 100 }), lanc({ amount_cents: 50, day: "2026-11-02" }), lanc({ kind: "income" }), lanc({ reimbursable_by: "rui" })];
    expect(gastosPorMes(ls, "2026-12", 2)).toEqual([{ mes: "2026-11", v: 50 }, { mes: "2026-12", v: 100 }]);
  });
});

describe("contas fixas e compras", () => {
  const regra = (frequency: Recorrente["frequency"], amount_cents: number, day_of_month: number | null = null) => ({ frequency, amount_cents, day_of_month, day_of_week: 1, month: 3, start_day: "2026-01-01", end_day: null, active: true }) as unknown as Recorrente;

  it("leva o custo semanal e o anual para o mês", () => {
    expect(custoMensal(regra("weekly", 1200))).toBe(5200);
    expect(custoMensal(regra("yearly", 12_000))).toBe(1000);
    expect(custoMensal(regra("monthly", 900, 10))).toBe(900);
  });

  it("limita o dia ao fim do mês", () => {
    expect(diaNoMes(regra("monthly", 1, 31), "2027-02-10")).toBe(28);
  });

  it("sugere o que já foi comprado, sem repetir e sem o que está na lista", () => {
    const item = (id: string, title: string, closed: string | null, checked: string | null = closed) => ({ id, title, quantity: "", checked_at: checked, closed_at: closed, deleted_at: null, created_at: "", updated_at: "" }) as ItemCompra;
    const itens = [item("1", "Leite", "2026-12-01T10:00:00.000Z"), item("2", "leite ", "2026-12-08T10:00:00.000Z"), item("3", "café", "2026-12-05T10:00:00.000Z"), item("4", "sal", "2026-12-05T10:00:00.000Z", null), item("5", "arroz", "2026-12-02T10:00:00.000Z")];
    expect(costuma(itens, [item("6", "Arroz", null)]).map((i) => i.id)).toEqual(["2", "3"]);
  });

  it("conta os dias em palavras", () => {
    expect(["2026-12-25", "2026-12-24", "2026-12-15"].map((d) => haQuantosDias(d, "2026-12-25"))).toEqual(["hoje", "ontem", "há 10 dias"]);
  });
});

describe("conta que varia", () => {
  const luz: Recorrente = { id: "luz", description: "luz", amount_cents: 11200, kind: "expense", account_id: "conta", category_id: null, frequency: "monthly", day_of_month: 15, day_of_week: null, month: null, start_day: "2026-01-01", end_day: null, active: true, as_task: true, variable: true, ...TS };
  const pagos = [
    lanc({ recurring_id: "luz", recurring_period: "2026-11", amount_cents: 11384 }),
    lanc({ recurring_id: "luz", recurring_period: "2026-10", amount_cents: 10939 }),
    lanc({ recurring_id: "luz", recurring_period: "2026-12", amount_cents: 11200, notes: "valor estimado" }),
  ];

  it("sugere o último valor pago e ignora o que foi só estimado", () => {
    expect(contaVariavel({ bill_id: "luz", paid_cents: null }, [luz], pagos)).toMatchObject({ sugestao: 11384 });
  });

  it("sem histórico sugere a estimativa, e o valor já digitado tem preferência", () => {
    expect(contaVariavel({ bill_id: "luz", paid_cents: null }, [luz], [])).toMatchObject({ sugestao: 11200, ultimo: null });
    expect(contaVariavel({ bill_id: "luz", paid_cents: 9900 }, [luz], pagos)).toMatchObject({ sugestao: 9900 });
  });

  it("tarefa comum e conta de valor fixo não perguntam nada", () => {
    expect(contaVariavel({ bill_id: null, paid_cents: null }, [luz], pagos)).toBeNull();
    expect(contaVariavel({ bill_id: "luz", paid_cents: null }, [{ ...luz, variable: false }], pagos)).toBeNull();
  });
});
