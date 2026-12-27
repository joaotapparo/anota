import { uuidv7, type Requisito, type Vaga } from "@anota/shared";
import { describe, expect, it } from "vitest";
import { ondeEntro, PASTAS, pastasDaGaveta, prazoPerto, quadroDeVagas, quantoTenho, situacao } from "./carreiraVista";

const TS = { created_at: "2027-01-01T12:00:00.000Z", updated_at: "2027-01-01T12:00:00.000Z", deleted_at: null };
const HOJE = "2027-01-18";
const vaga = (company: string, mais: Partial<Vaga> = {}): Vaga => ({ id: uuidv7(), company, role: "segurança", score: 8, deadline: null, mode: "", reason: "", url: "", requirement_ids: [], stage: "want", sent_on: null, interviewed_on: null, ...TS, ...mais });
const requisito = (title: string, jobs: number, level: number): Requisito => ({ id: uuidv7(), title, jobs, level, ...TS });
const nomes = (vs: readonly Vaga[]) => vs.map((v) => v.company);

describe("vagas", () => {
  it("ordena pelo prazo que fecha antes, deixa sem prazo depois e vencida por último", () => {
    const q = quadroDeVagas([vaga("sem", { score: 5 }), vaga("vencida", { deadline: "2027-01-10" }), vaga("longe", { deadline: "2027-02-01" }), vaga("perto", { deadline: "2027-01-20" }), vaga("sem nota", { score: null })], HOJE, 60);
    expect(nomes(q.prontas)).toEqual(["perto", "longe", "sem", "sem nota", "vencida"]);
  });

  it("conta a semana de segunda a domingo e nunca passa de zero no que falta", () => {
    const enviada = (d: string) => vaga(d, { stage: "sent", sent_on: d });
    const q = quadroDeVagas([enviada("2027-01-18"), enviada("2027-01-17"), enviada("2027-01-11"), vaga("x", { stage: "closed", sent_on: "2027-01-04", interviewed_on: "2027-01-08" })], HOJE, 60);
    expect(q).toMatchObject({ naSemana: 1, faltam: 59, total: 4, entrevistas: 1 });
    expect(q.semanas.map((s) => s.n)).toEqual([0, 1, 2, 1]);
    expect(quadroDeVagas([enviada(HOJE)], HOJE, 0).faltam).toBe(0);
  });

  it("diz a situação em palavras", () => {
    const de = (mais: Partial<Vaga>) => situacao(vaga("a", mais), HOJE);
    expect([de({}), de({ deadline: "2027-01-10" }), de({ deadline: "2027-01-19" }), de({ deadline: "2027-02-01" })]).toEqual(["sem prazo", "venceu", "fecha amanhã", "01 fev"]);
    expect([de({ stage: "sent", sent_on: HOJE }), de({ stage: "sent", sent_on: "2027-01-10" }), de({ stage: "offer", sent_on: HOJE, interviewed_on: HOJE })]).toEqual(["hoje", "há 8 dias", "proposta"]);
    expect(prazoPerto(vaga("a", { deadline: HOJE }), HOJE)).toBe(true);
    expect(prazoPerto(vaga("a", { deadline: HOJE, stage: "sent", sent_on: HOJE }), HOJE)).toBe(false);
  });

  it("a gaveta tem teto e sempre mostra a escolhida", () => {
    const muitas = Array.from({ length: 12 }, (_, i) => vaga(`v${String(i).padStart(2, "0")}`));
    const q = quadroDeVagas(muitas, HOJE, 60);
    expect(nomes(pastasDaGaveta(q, muitas[1]!))).toHaveLength(PASTAS);
    expect(nomes(pastasDaGaveta(q, muitas[11]!)).at(-1)).toBe("v11");
  });
});

describe("requisitos", () => {
  it("pesa pelo número de vagas e mostra onde já dá para entrar", () => {
    const rs = [requisito("Android", 9, 1), requisito("Python", 3, 2), requisito("nuvem", 0, 0)];
    expect(quantoTenho(rs)).toBe(63);
    expect(quantoTenho([])).toBe(0);
    const [android, python] = rs as [Requisito, Requisito, Requisito];
    const v = [vaga("meio", { requirement_ids: [android.id, python.id] }), vaga("cheia", { requirement_ids: [python.id] }), vaga("sem"), vaga("foi", { requirement_ids: [python.id], stage: "sent", sent_on: HOJE })];
    expect(ondeEntro(v, rs).map((e) => [e.vaga.company, e.pct, e.falta])).toEqual([["cheia", 100, null], ["meio", 75, "Android"]]);
  });
});
