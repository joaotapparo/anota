import { inicioDoDiaLocal, uuidv7, type Tarefa } from "@anota/shared";
import { describe, expect, it } from "vitest";
import { codigoArea, conjunto, destinoDaCaptura, concluidaHoje, grupos, idVista, naArea, paraVista, rotuloData, SEM_AREA, vencimento, type Dia } from "./vista";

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
    vista({ title: "sem área", inbox: true, due_at: "2026-12-17T12:00:00.000Z" }),
  ];
  const nomes = (lista: typeof ts) => lista.map((t) => t.titulo);

  it("hoje reúne atrasadas, de hoje e fixadas", () => {
    expect(nomes(conjunto("hoje", ts))).toEqual(["atrasada", "de hoje", "fixada amanhã", "sem área"]);
  });

  it("abertas mostra cada tarefa uma vez só, do mais urgente ao sem data (regressão)", () => {
    const abertas = conjunto("abertas", [...ts].reverse());
    expect(abertas).toHaveLength(ts.length);
    expect(grupos(abertas).map((g) => [g[0], nomes(g[1])])).toEqual([
      ["atrasadas", ["atrasada"]],
      ["hoje", ["sem área", "de hoje", "fixada amanhã"]],
      ["próximas", ["agendada"]],
      ["sem data", ["sem data"]],
    ]);
  });

  it("uma atrasada fixada não se repete no grupo de hoje (regressão)", () => {
    const fixada = vista({ title: "x", pinned: true, due_at: "2026-12-16T03:00:00.000Z" });
    expect(grupos([fixada]).map((g) => g[0])).toEqual(["atrasadas"]);
  });

  it("tarefa de projeto só entra em abertas quando é para hoje ou está atrasada", () => {
    const doProjeto = [
      vista({ title: "meta hoje", project_id: "p1", due_at: "2026-12-17T12:00:00.000Z" }),
      vista({ title: "meta depois", project_id: "p1", due_at: "2026-12-20T03:00:00.000Z" }),
      vista({ title: "meta solta", project_id: "p1" }),
    ];
    expect(nomes(conjunto("abertas", doProjeto))).toEqual(["meta hoje"]);
    expect(nomes(conjunto({ tipo: "project", id: "p1" }, doProjeto))).toEqual(["meta hoje", "meta depois", "meta solta"]);
  });

  it("projeto arquivado não tem aba, então as tarefas dele ficam em abertas", () => {
    const orfa = paraVista(tarefa({ title: "órfã", project_id: "p9" }), dia, () => null, () => false);
    expect(nomes(conjunto("abertas", [orfa]))).toEqual(["órfã"]);
  });

  it("sem área deixa de fora o que tem área ou projeto", () => {
    const lista = [vista({ title: "solta" }), vista({ title: "com área", area_id: "a1" }), vista({ title: "da meta", project_id: "p1" })];
    expect(nomes(lista.filter((t) => naArea(t, SEM_AREA)))).toEqual(["solta"]);
    expect(nomes(lista.filter((t) => naArea(t, "a1")))).toEqual(["com área"]);
    expect(lista.filter((t) => naArea(t, null))).toHaveLength(3);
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
    expect((["abertas", { tipo: "project", id: "def" }] as const).map((v) => idVista(v))).toEqual(["abertas", "project:def"]);
  });

  it("o código da área são as duas primeiras letras sem acento", () => {
    expect(codigoArea("Aprendizado")).toBe("AP");
    expect(codigoArea("Pessoal")).toBe("PE");
    expect(codigoArea("Saúde")).toBe("SA");
  });
});

describe("destino da captura (regressão)", () => {
  const projeto = "01a283df-9e00-7000-8000-000000000005";

  it("dentro de um projeto, a tarefa fica no projeto e herda a área dele", () => {
    expect(destinoDaCaptura({ tipo: "project", id: projeto }, { inbox: true })).toEqual({ area_id: null, project_id: projeto, inbox: false });
  });

  it("em abertas, quem decide é o parser", () => {
    expect(destinoDaCaptura("abertas", { inbox: true })).toEqual({ area_id: null, project_id: null, inbox: true });
    expect(destinoDaCaptura("abertas", { inbox: false })).toEqual({ area_id: null, project_id: null, inbox: false });
  });
});
