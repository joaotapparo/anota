import { inicioDoDiaLocal, uuidv7, type Tarefa } from "@anota/shared";
import { describe, expect, it } from "vitest";
import { codigoArea, conjunto, destinoDaCaptura, concluidaHoje, grupos, idVista, paraVista, rotuloData, vencimento, type Dia } from "./vista";

const OFFSET = -180;
const AGORA = Date.UTC(2026, 11, 17, 15);
const dia: Dia = { inicio: inicioDoDiaLocal(AGORA, OFFSET), fim: inicioDoDiaLocal(AGORA, OFFSET) + 86_400_000, offset: OFFSET };

function tarefa(parcial: Partial<Tarefa> = {}): Tarefa {
  const instante = "2026-12-01T12:00:00.000Z";
  return {
    id: uuidv7(),
    title: "Tarefa",
    notes: "",
    area_id: null,
    project_id: null,
    inbox: false,
    pinned: false,
    due_at: null,
    recurrence: null,
    series_id: null,
    series_idx: null,
    status: "open",
    completed_at: null,
    created_at: instante,
    updated_at: instante,
    deleted_at: null,
    ...parcial,
  };
}

const vista = (parcial: Partial<Tarefa>) => paraVista(tarefa(parcial), dia, () => null);

describe("paraVista", () => {
  it("classifica pelo vencimento em relação ao dia local", () => {
    expect(vista({ due_at: "2026-12-16T03:00:00.000Z" })).toMatchObject({ classe: "atrasada", atraso: "ontem" });
    expect(vista({ due_at: "2026-12-15T03:00:00.000Z" })).toMatchObject({ classe: "atrasada", atraso: "ter" });
    expect(vista({ due_at: "2026-12-07T03:00:00.000Z" })).toMatchObject({ classe: "atrasada", atraso: "07/12" });
    expect(vista({ due_at: "2026-12-17T12:00:00.000Z" })).toMatchObject({ classe: "hoje", hora: "09:00", semHora: false });
    expect(vista({ due_at: "2026-12-17T03:00:00.000Z" })).toMatchObject({ classe: "hoje", hora: null, semHora: true });
    expect(vista({ due_at: "2026-12-18T03:00:00.000Z" })).toMatchObject({ classe: "agendada", quando: "amanhã" });
    expect(vista({ due_at: "2026-12-19T03:00:00.000Z" })).toMatchObject({ classe: "agendada", quando: "sáb" });
    expect(vista({})).toMatchObject({ classe: "semdata", quando: null, atraso: null });
    expect(vista({ pinned: true })).toMatchObject({ classe: "hoje", semHora: false });
  });

  it("herda a área do projeto quando não tem área própria", () => {
    const comProjeto = paraVista(tarefa({ project_id: "p1" }), dia, (id) => (id === "p1" ? "a1" : null));
    expect(comProjeto).toMatchObject({ area: "a1", areaPropria: false, projeto: "p1" });
    expect(paraVista(tarefa({ project_id: "p1", area_id: "a2" }), dia, () => "a1")).toMatchObject({ area: "a2", areaPropria: true });
  });

  it("resume o vencimento num rótulo", () => {
    expect(vencimento(vista({ due_at: "2026-12-16T03:00:00.000Z" }))).toBe("ontem · atrasada");
    expect(vencimento(vista({ due_at: "2026-12-17T12:00:00.000Z" }))).toBe("hoje · 09:00");
    expect(vencimento(vista({ due_at: "2026-12-17T03:00:00.000Z" }))).toBe("hoje · sem hora");
    expect(vencimento(vista({}))).toBe("sem data");
  });
});

describe("conjunto e grupos", () => {
  const ts = [
    vista({ title: "atrasada", due_at: "2026-12-16T03:00:00.000Z" }),
    vista({ title: "de hoje", due_at: "2026-12-17T12:00:00.000Z" }),
    vista({ title: "fixada amanhã", pinned: true, due_at: "2026-12-18T03:00:00.000Z" }),
    vista({ title: "agendada", due_at: "2026-12-20T03:00:00.000Z" }),
    vista({ title: "sem data" }),
    vista({ title: "da inbox", inbox: true, due_at: "2026-12-17T12:00:00.000Z" }),
  ];
  const nomes = (lista: typeof ts) => lista.map((t) => t.titulo);

  it("hoje reúne atrasadas, de hoje e fixadas", () => {
    expect(nomes(conjunto("hoje", ts))).toEqual(["atrasada", "de hoje", "fixada amanhã", "da inbox"]);
    expect(grupos("hoje", conjunto("hoje", ts)).map((g) => g[0])).toEqual(["atrasadas", "hoje"]);
  });

  it("nas outras vistas entram agendadas e sem data, e a fixada fica com as de hoje", () => {
    const area = conjunto({ tipo: "area", id: "a1" }, ts.map((t) => ({ ...t, area: "a1" })));
    expect(nomes(area)).toHaveLength(6);
    expect(grupos({ tipo: "area", id: "a1" }, area).map((g) => [g[0], nomes(g[1])])).toEqual([
      ["atrasadas", ["atrasada"]],
      ["com data hoje", ["de hoje", "fixada amanhã", "da inbox"]],
      ["agendadas", ["agendada"]],
      ["sem data", ["sem data"]],
    ]);
  });

  it("inbox e projeto filtram por pertencimento", () => {
    expect(nomes(conjunto("inbox", ts))).toEqual(["da inbox"]);
    const noProjeto = ts.map((t) => ({ ...t, projeto: t.titulo === "sem data" ? "p1" : null }));
    expect(nomes(conjunto({ tipo: "project", id: "p1" }, noProjeto))).toEqual(["sem data"]);
  });

  it("só mostra como concluída a que foi concluída hoje", () => {
    const hoje = vista({ status: "done", completed_at: "2026-12-17T14:00:00.000Z" });
    const ontem = vista({ status: "done", completed_at: "2026-12-17T02:59:00.000Z" });
    expect(concluidaHoje(hoje, dia)).toBe(true);
    expect(concluidaHoje(ontem, dia)).toBe(false);
  });
});

describe("rótulos e identificadores", () => {
  it("rotuloData nomeia a data da captura", () => {
    expect(rotuloData(Date.UTC(2026, 11, 17, 12), dia)).toBe("hoje · 09:00");
    expect(rotuloData(Date.UTC(2026, 11, 18, 3), dia)).toBe("amanhã");
    expect(rotuloData(Date.UTC(2026, 11, 19, 3), dia)).toBe("depois");
    expect(rotuloData(Date.UTC(2026, 11, 21, 12), dia)).toBe("seg 21 · 09:00");
  });

  it("idVista dá um nome a cada vista", () => {
    expect((["hoje", { tipo: "area", id: "abc" }, { tipo: "project", id: "def" }] as const).map((v) => idVista(v))).toEqual(["hoje", "area:abc", "project:def"]);
  });

  it("o código da área são as duas primeiras letras sem acento", () => {
    expect(codigoArea("Aprendizado")).toBe("AP");
    expect(codigoArea("Pessoal")).toBe("PE");
    expect(codigoArea("Saúde")).toBe("SA");
  });
});

describe("destino da captura (regressão)", () => {
  const area = "01a283df-9e00-7000-8000-000000000001";
  const projeto = "01a283df-9e00-7000-8000-000000000005";

  it("dentro de uma área, a tarefa fica na área e fora da inbox, com ou sem data", () => {
    expect(destinoDaCaptura({ tipo: "area", id: area }, { inbox: true })).toEqual({ area_id: area, project_id: null, inbox: false });
    expect(destinoDaCaptura({ tipo: "area", id: area }, { inbox: false })).toEqual({ area_id: area, project_id: null, inbox: false });
  });

  it("dentro de um projeto, a tarefa fica no projeto e herda a área dele", () => {
    expect(destinoDaCaptura({ tipo: "project", id: projeto }, { inbox: true })).toEqual({ area_id: null, project_id: projeto, inbox: false });
  });

  it("em hoje e na inbox, quem decide é o parser", () => {
    expect(destinoDaCaptura("hoje", { inbox: true })).toEqual({ area_id: null, project_id: null, inbox: true });
    expect(destinoDaCaptura("inbox", { inbox: false })).toEqual({ area_id: null, project_id: null, inbox: false });
  });
});

describe("próximos e todas", () => {
  const amanhaCedo = vista({ title: "a", due_at: "2026-12-18T12:00:00.000Z" });
  const amanha = vista({ title: "b", due_at: "2026-12-18T03:00:00.000Z" });
  const depois = vista({ title: "c", due_at: "2026-12-30T03:00:00.000Z" });
  const solta = vista({ title: "d", inbox: true });
  const daArea = { ...vista({ title: "e" }), area: "x" };

  it("próximos agrupa por dia e ordena pela data", () => {
    const ts = conjunto("proximos", [depois, amanhaCedo, solta, amanha]);
    expect(ts.map((t) => t.titulo)).toEqual(["b", "a", "c"]);
    expect(grupos("proximos", ts).map(([nome, lista]) => [nome, lista.length])).toEqual([["amanhã", 2], ["30/12", 1]]);
  });

  it("todas agrupa por área e deixa a inbox de fora", () => {
    const ts = conjunto("todas", [solta, daArea, amanha]);
    expect(grupos("todas", ts, () => "Casa").map(([nome, lista]) => [nome, lista.length])).toEqual([["casa", 1], ["sem área", 1]]);
  });
});
