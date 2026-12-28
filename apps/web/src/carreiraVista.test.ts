import { uuidv7, type Busca, type MetaFixa, type Requisito, type Vaga } from "@anota/shared";
import { describe, expect, it } from "vitest";
import { abreCom, bandeja, estudos, filtrar, medidores, parecida, porDia, resumoDaBusca, ritmo, situacao } from "./carreiraVista";

const TS = { created_at: "2027-01-01T12:00:00.000Z", updated_at: "2027-01-01T12:00:00.000Z", deleted_at: null };
const HOJE = "2027-01-18";
const vaga = (company: string, mais: Partial<Vaga> = {}): Vaga => ({ id: uuidv7(), company, role: "segurança", score: 8, deadline: null, mode: "", reason: "", url: "", requirement_ids: [], source: "", area: "appsec", level: "mid", place: "remote", certs: "", posted_on: null, seen_on: "2026-12-27", closed_on: null, confirmed: true, target_id: null, resume_ready: false, skipped_on: null, later_on: null, stage: "want", sent_on: null, interviewed_on: null, ...TS, ...mais });
const requisito = (title: string, level: number): Requisito => ({ id: uuidv7(), title, jobs: 0, level, terms: [], proof: "", ...TS });
const nomes = (vs: readonly Vaga[]) => vs.map((v) => v.company);

describe("vagas", () => {
  it("diz a situação em palavras, e só alerta o que tem pressa", () => {
    const de = (mais: Partial<Vaga>) => situacao(vaga("a", mais), HOJE);
    expect([de({}), de({ posted_on: "2027-01-17" }), de({ deadline: "2027-01-19" }), de({ deadline: "2027-02-01" }), de({ confirmed: false }), de({ closed_on: HOJE }), de({ skipped_on: HOJE })].map((s) => [s.texto, s.atencao])).toEqual([["aberta", false], ["ontem", false], ["fecha amanhã", true], ["até 01 fev", false], ["não confirmada", false], ["fechou", true], ["não serve", false]]);
    expect([de({ stage: "sent", sent_on: "2027-01-10" }), de({ stage: "offer", sent_on: HOJE, interviewed_on: HOJE })].map((s) => s.texto)).toEqual(["mandei há 8 dias", "proposta"]);
  });

  it("filtra por nível, área e texto, e a pronta aparece mesmo acima do nível", () => {
    const vs = [vaga("mim"), vaga("acima", { level: "senior", area: "soc" }), vaga("longe", { place: "far" }), vaga("pronta", { level: "senior", resume_ready: true }), vaga("Ipê", { certs: "OSCP", area: "soc" })];
    const de = (nivel: "meu" | "acima" | "todas", texto = "", areas: Vaga["area"][] = []) => nomes(filtrar(vs, nivel, new Set(areas), texto).vagas);
    expect([de("meu"), de("acima"), de("todas").length, de("todas", "ipe oscp"), de("todas", "", ["soc"])]).toEqual([["mim", "pronta", "Ipê"], ["acima", "pronta"], 5, ["Ipê"], ["acima", "Ipê"]]);
    expect(filtrar(vs, "meu", new Set(["grc"]), "").areas).toEqual([{ id: "appsec", n: 2 }, { id: "soc", n: 1 }, { id: "grc", n: 0 }]);
  });

  it("separa as bandejas, a semana, o ritmo e a parecida", () => {
    const mandada = vaga("Ipê", { stage: "sent", sent_on: "2027-01-19", closed_on: HOJE });
    const vs = [mandada, vaga("ipe", { posted_on: "2027-01-10" }), vaga("fora", { skipped_on: HOJE }), vaga("não", { stage: "closed", sent_on: "2027-01-04" }), vaga("velha", { posted_on: "2026-12-01" }), vaga("x", { posted_on: HOJE })];
    expect([nomes(bandeja(vs, "sent")), nomes(bandeja(vs, "closed"))]).toEqual([["Ipê"], ["fora", "não"]]);
    expect(porDia(vs, HOJE).map((d) => d.n)).toEqual([0, 1, 0, 0, 0, 0, 0]);
    expect(ritmo(vs, HOJE)).toBe(1);
    expect(parecida(vs[1]!, vs)).toBe(mandada);
    expect(parecida(vs[2]!, vs)).toBeNull();
  });

  it("conta como foi a busca", () => {
    const b: Busca = { id: uuidv7(), cities: [], day: HOJE, step: 0, position: 0, found: 0, added: 1, closed: 2, infra: 0, finished_at: TS.created_at, last_day: HOJE, error: null, ...TS };
    expect([resumoDaBusca(undefined, HOJE), resumoDaBusca(b, HOJE), resumoDaBusca({ ...b, finished_at: null }, HOJE), resumoDaBusca({ ...b, finished_at: null, day: null }, HOJE), resumoDaBusca({ ...b, error: "sem rede" }, HOJE)]).toEqual(["busca desligada", "busca de hoje · 1 nova · 2 fecharam", "buscando · 1 nova", "ainda não buscou", "a busca parou · sem rede"]);
  });
});

describe("o que falta", () => {
  const [web, ci, siem] = [requisito("web", 1), requisito("ci", 0), requisito("siem", 0)];
  const rs = [web, ci, siem];
  const fila = [vaga("a", { requirement_ids: [web.id, ci.id] }), vaga("b", { requirement_ids: [web.id, siem.id] }), vaga("c", { requirement_ids: [web.id, siem.id] }), vaga("d", { requirement_ids: [web.id] }), vaga("e", { requirement_ids: [web.id, ci.id], level: "lead" })];

  it("conta só anúncio com dois requisitos lidos e ordena pelo que mais abre", () => {
    expect(abreCom(fila, new Map([[web.id, 1]]))).toEqual({ abre: 0, de: 3 });
    expect(abreCom(fila, new Map([[web.id, 1], [ci.id, 2]]))).toEqual({ abre: 1, de: 3 });
    expect(estudos(fila, rs).map((e) => [e.requisito.title, e.ganho, e.pedem])).toEqual([["siem", 2, 2], ["ci", 1, 1]]);
  });

  it("a meta sem requisito próprio aprende com o último anúncio, e a pronta entra depois", () => {
    const meta = (company: string, role: string, sort: number, names: string[], requirement_ids: string[] = []): MetaFixa => ({ id: uuidv7(), company, role, sort, names, requirement_ids, ...TS });
    const metas = [meta("Lume", "móvel", 0, ["lume"], [web.id]), meta("Lume", "nuvem", 1, ["lume"], [ci.id]), meta("Ipê", "", 2, ["ipe"]), meta("Vértice", "", 3, ["vertice"])];
    const vagas = [vaga("Ipê", { target_id: metas[2]!.id, level: "lead", requirement_ids: [siem.id] }), vaga("Lume", { target_id: metas[0]!.id }), vaga("pronta", { resume_ready: true, requirement_ids: [web.id] })];
    expect(medidores(metas, vagas, vagas, HOJE).map((m) => [m.nome, m.pede, m.aberta?.company ?? null])).toEqual([["Lume móvel", [web.id], "Lume"], ["Lume nuvem", [ci.id], "Lume"], ["Ipê", [siem.id], null], ["Vértice", [], null], ["pronta", [web.id], "pronta"]]);
    const ipe = vaga("Ipê", { target_id: metas[2]!.id, resume_ready: true, requirement_ids: [siem.id] });
    expect(medidores(metas, [ipe], [ipe], HOJE).filter((m) => m.nome === "Ipê")).toHaveLength(1);
  });
});
