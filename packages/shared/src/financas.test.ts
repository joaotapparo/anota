import { describe, expect, it } from "vitest";
import { LancamentoCriacaoSchema, RecorrenteCriacaoSchema, periodoDoDia, periodoRecorrente, vencida, type RegraRecorrente } from "./financas";

const mensal = (dia: number): RegraRecorrente => ({ frequency: "monthly", day_of_month: dia, day_of_week: null, month: null });
const ativa = { start_day: "2026-01-01", end_day: null, active: true };

describe("periodoRecorrente", () => {
  it("mensal vence no dia do mês e encurta em meses menores", () => {
    expect(periodoRecorrente(mensal(5), "2026-12-24")).toEqual({ periodo: "2026-12", vencimento: "2026-12-05" });
    expect(periodoRecorrente(mensal(31), "2027-02-10")).toEqual({ periodo: "2027-02", vencimento: "2027-02-28" });
  });

  it("semanal usa a semana de segunda a domingo", () => {
    const sexta: RegraRecorrente = { frequency: "weekly", day_of_month: null, day_of_week: 5, month: null };
    const domingo: RegraRecorrente = { frequency: "weekly", day_of_month: null, day_of_week: 0, month: null };
    expect(periodoRecorrente(sexta, "2026-12-24")).toEqual({ periodo: "2026-12-21", vencimento: "2026-12-25" });
    expect(periodoRecorrente(domingo, "2026-12-27")).toEqual({ periodo: "2026-12-21", vencimento: "2026-12-27" });
  });

  it("anual só vence no mês configurado", () => {
    const anual: RegraRecorrente = { frequency: "yearly", day_of_month: 10, day_of_week: null, month: 3 };
    expect(periodoRecorrente(anual, "2026-12-24")).toBeNull();
    expect(periodoRecorrente(anual, "2027-03-02")).toEqual({ periodo: "2027", vencimento: "2027-03-10" });
  });
});

describe("vencida", () => {
  it("respeita início, fim, ativa e o dia do vencimento", () => {
    expect(vencida({ ...mensal(5), ...ativa }, "2026-12-04")).toBeNull();
    expect(vencida({ ...mensal(5), ...ativa }, "2026-12-05")?.periodo).toBe("2026-12");
    expect(vencida({ ...mensal(5), ...ativa, active: false }, "2026-12-24")).toBeNull();
    expect(vencida({ ...mensal(5), ...ativa, start_day: "2026-12-25" }, "2026-12-24")).toBeNull();
    expect(vencida({ ...mensal(5), ...ativa, end_day: "2026-11-30" }, "2026-12-24")).toBeNull();
  });
});

describe("periodoDoDia", () => {
  it("dá a chave do período de uma data já lançada", () => {
    expect(periodoDoDia({ frequency: "monthly" }, "2026-12-05")).toBe("2026-12");
    expect(periodoDoDia({ frequency: "weekly" }, "2026-12-27")).toBe("2026-12-21");
    expect(periodoDoDia({ frequency: "yearly" }, "2026-03-10")).toBe("2026");
  });
});

describe("esquemas", () => {
  const id = "019b4a3e-0000-7000-8000-000000000001";
  it("lançamento exige centavos inteiros positivos", () => {
    const base = { id, account_id: id, kind: "expense", description: "café", day: "2026-12-24" };
    expect(LancamentoCriacaoSchema.safeParse({ ...base, amount_cents: 1550 }).success).toBe(true);
    expect(LancamentoCriacaoSchema.safeParse({ ...base, amount_cents: 15.5 }).success).toBe(false);
    expect(LancamentoCriacaoSchema.safeParse({ ...base, amount_cents: 0 }).success).toBe(false);
  });

  it("recorrente semanal pede o dia da semana", () => {
    const base = { id, account_id: id, kind: "expense", description: "feira", amount_cents: 100, start_day: "2026-12-01" };
    expect(RecorrenteCriacaoSchema.safeParse({ ...base, frequency: "weekly" }).success).toBe(false);
    expect(RecorrenteCriacaoSchema.safeParse({ ...base, frequency: "weekly", day_of_week: 6 }).success).toBe(true);
    expect(RecorrenteCriacaoSchema.safeParse({ ...base, day_of_month: 5 }).success).toBe(true);
  });
});
