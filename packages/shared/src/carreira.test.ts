import { describe, expect, it } from "vitest";
import { compensar, concluirFase, mandadasSemEntrevista, moverVaga, percurso, revisar, segundaDe, tocarTarefa, VagaPatchSchema, type Fase, type Mundo, type TarefaDeFase, type Vaga } from "./carreira";
import { somarDias } from "./habitos";
import { uuidv7 } from "./uuid";

const TS = { created_at: "2027-01-01T12:00:00.000Z", updated_at: "2027-01-01T12:00:00.000Z", deleted_at: null };
const HOJE = "2027-01-18";
const mundo = (sort: number, start_day: string): Mundo => ({ id: uuidv7(), sort, name: `m${sort}`, title: "título", start_day, end_day: "2027-12-31", ready_when: "pronto", ...TS });
const tarefa = (key: string, mais: Partial<TarefaDeFase> = {}): TarefaDeFase => ({ key, title: key, target: 1, source: "manual", job_id: null, ...mais });
const fase = (m: Mundo, sort: number, tasks: TarefaDeFase[], mais: Partial<Fase> = {}): Fase => ({ id: uuidv7(), world_id: m.id, sort, title: `f${sort}`, due_day: "2027-03-31", tasks, exchange: null, exchange_max: 0, progress: {}, compensated: 0, review: [], reviewed_on: null, done_on: null, ...TS, ...mais });
const vaga = (mais: Partial<Vaga> = {}): Vaga => ({ id: uuidv7(), company: "Aurora", role: "segurança", score: 8, deadline: null, mode: "", reason: "", url: "", requirement_ids: [], stage: "want", sent_on: null, interviewed_on: null, ...TS, ...mais });
const enviada = (sent_on: string): Vaga => vaga({ stage: "sent", sent_on });
const entrevistada = (d: string): Vaga => vaga({ stage: "interview", sent_on: d, interviewed_on: d });

const m1 = mundo(0, "2027-01-01");
const m2 = mundo(1, "2027-04-01");
const ver = (fases: Fase[], vagas: Vaga[] = [], hoje = HOJE) => percurso([m1, m2], fases, vagas, hoje);
const primeira = (fases: Fase[], vagas: Vaga[] = [], hoje = HOJE) => ver(fases, vagas, hoje).mundos[0]!.fases[0]!;

describe("fases", () => {
  it("só libera a conclusão com todas as tarefas feitas, e desmarcar reabre", () => {
    const f = fase(m1, 0, [tarefa("a"), tarefa("b", { target: 2 })], { progress: { a: 1, b: 1 } });
    expect(concluirFase(primeira([f]), HOJE)).toBeNull();
    const cheia = { ...f, ...tocarTarefa(primeira([f]), "b") };
    expect(cheia.progress).toEqual({ a: 1, b: 2 });
    expect(tocarTarefa(primeira([cheia]), "b")).toBeNull();
    const feita = { ...cheia, ...concluirFase(primeira([cheia]), HOJE) };
    expect(primeira([feita]).feita).toBe(true);
    expect(tocarTarefa(primeira([feita]), "a")).toEqual({ progress: { a: 0, b: 2 }, done_on: null });
  });

  it("abre o mundo seguinte ao terminar o anterior ou quando a data chega", () => {
    const a = fase(m1, 0, [tarefa("a")]);
    const b = fase(m2, 0, [tarefa("b")]);
    expect(ver([a, b]).mundos[1]?.aberto).toBe(false);
    expect(tocarTarefa(ver([a, b]).mundos[1]!.fases[0]!, "b")).toBeNull();
    const pronta = { ...a, progress: { a: 1 }, done_on: HOJE };
    expect(ver([pronta, b])).toMatchObject({ feitas: 1, total: 2, agora: { fase: { id: b.id } } });
    const tarde = ver([a, b], [], "2027-04-01");
    expect(tarde.agora?.fase.id).toBe(b.id);
    expect(tarde.mundos[0]?.fases[0]?.aberta).toBe(true);
    expect(ver([a, { ...b, progress: { b: 1 }, done_on: HOJE }], [], "2027-04-01").agora?.fase.id).toBe(a.id);
  });

  it("não tem fase de agora sem plano nem com tudo feito", () => {
    expect(percurso([], [], [], HOJE)).toEqual({ mundos: [], agora: null, feitas: 0, total: 0 });
    expect(ver([fase(m1, 0, [tarefa("a")], { progress: { a: 1 }, done_on: HOJE })]).agora).toBeNull();
  });

  it("marca a tarefa ligada a uma vaga quando a vaga é mandada", () => {
    const v = vaga();
    const f = fase(m1, 0, [tarefa("v", { source: "job", job_id: v.id })]);
    expect(primeira([f], [v]).pronta).toBe(false);
    expect(tocarTarefa(primeira([f], [v]), "v")).toBeNull();
    expect(primeira([f], [{ ...v, stage: "closed", sent_on: HOJE }]).pronta).toBe(true);
    const feita = { ...f, progress: { v: 1 }, done_on: HOJE };
    expect(primeira([feita], [v]).feita).toBe(false);
  });

  it("reparte entrevistas e semanas entre as fases, sem contar duas vezes", () => {
    const e = (sort: number, mais: Partial<Fase> = {}) => fase(m1, sort, [tarefa("e", { source: "interviews", target: 2 })], mais);
    const vagas = [entrevistada("2027-01-04"), entrevistada("2027-01-05"), entrevistada("2027-01-06")];
    expect(ver([e(0), e(1)], vagas).mundos[0]?.fases.map((f) => f.tarefas[0]?.tem)).toEqual([2, 1]);
    const porEsforco = e(0, { exchange: "interviews", exchange_max: 3, compensated: 1, progress: { e: 1 }, done_on: HOJE });
    expect(ver([porEsforco, e(1)], vagas).mundos[0]?.fases.map((f) => f.tarefas[0]?.tem)).toEqual([1, 2]);
    const semanas = fase(m1, 0, [tarefa("s", { source: "weeks", target: 10 })]);
    const cheia = Array.from({ length: 60 }, (_, i) => enviada(somarDias("2027-01-04", i % 7)));
    expect(primeira([semanas], [...cheia, enviada("2027-01-11")]).tarefas[0]?.tem).toBe(1);
    expect(primeira([semanas], cheia.slice(1)).tarefas[0]?.tem).toBe(0);
  });
});

describe("compensação e revisão", () => {
  const e = (mais: Partial<Fase> = {}) => fase(m1, 0, [tarefa("e", { source: "interviews", target: 4 })], { exchange: "interviews", exchange_max: 3, ...mais });

  it("cada troca vale uma, até o limite, e o limite sem resultado abre a revisão", () => {
    expect(compensar(primeira([e()]))).toEqual({ compensated: 1 });
    expect(primeira([e({ compensated: 3 })], [entrevistada("2027-01-04")]).pronta).toBe(true);
    const travada = primeira([e({ compensated: 3 })]);
    expect(travada).toMatchObject({ pronta: false, emRevisao: true });
    expect(compensar(travada)).toBeNull();
    expect(compensar(primeira([fase(m1, 0, [tarefa("a")])]))).toBeNull();
  });

  it("300 candidaturas sem entrevista abrem a revisão, que passa a fase e zera a conta", () => {
    const vagas = Array.from({ length: 300 }, () => enviada("2027-01-10"));
    expect(primeira([e()], vagas.slice(1)).emRevisao).toBe(false);
    expect(primeira([e()], vagas).emRevisao).toBe(true);
    expect(primeira([e({ exchange: "accepted" })], vagas).emRevisao).toBe(false);
    let f = e();
    for (const i of [2, 0, 1]) f = { ...f, ...revisar(primeira([f], vagas), i, HOJE) };
    expect(f).toMatchObject({ review: [0, 1, 2], reviewed_on: HOJE });
    expect(primeira([f], vagas).pronta).toBe(true);
    expect(mandadasSemEntrevista(vagas, [f])).toBe(0);
    expect(revisar(primeira([e({ review: [0] })], vagas), 0, HOJE)).toEqual({ review: [], reviewed_on: null });
  });
});

describe("vagas", () => {
  it("cada andamento guarda as datas que combinam com ele", () => {
    const quero = { stage: "want", sent_on: null, interviewed_on: null } as const;
    const mandei = moverVaga(quero, "sent", HOJE);
    const conversa = moverVaga(mandei, "interview", "2027-01-20");
    expect(conversa).toEqual({ stage: "interview", sent_on: HOJE, interviewed_on: "2027-01-20" });
    expect(moverVaga(conversa, "closed", "2027-01-25")).toEqual({ ...conversa, stage: "closed" });
    expect(moverVaga(mandei, "closed", "2027-01-25").interviewed_on).toBeNull();
    expect(moverVaga(conversa, "want", HOJE)).toEqual(quero);
    for (const v of [quero, mandei, conversa]) expect(VagaPatchSchema.safeParse(v).success).toBe(true);
    expect(VagaPatchSchema.safeParse({ ...quero, stage: "sent" }).success).toBe(false);
    expect(VagaPatchSchema.safeParse({ ...mandei, stage: "offer" }).success).toBe(false);
  });

  it("a semana começa na segunda", () => {
    expect(["2027-01-04", "2027-01-10", "2027-01-11", "2026-12-27"].map(segundaDe)).toEqual(["2027-01-04", "2027-01-04", "2027-01-11", "2026-12-21"]);
  });
});
