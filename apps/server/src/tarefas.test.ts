import { doIso, fimDoDiaLocal, idOcorrencia, inicioDoDiaLocal, localParaMs, MS_DIA, partesLocais, paraIso, uuidv7, type Tarefa } from "@anota/shared";
import { env } from "cloudflare:test";
import { Hono } from "hono";
import { beforeEach, describe, expect, it } from "vitest";
import { type Env } from "./http";
import { rotasTarefas } from "./tarefas";
import { limparBanco } from "./testes/banco";

const TZ = -180;
const MS_HORA = 3_600_000;
const TS = "2026-12-17T12:00:00.000Z";
const ID_SEED = "01a283df-9e00-7000-8000-000000000006";

const app = new Hono<Env>().route("/v1/tasks", rotasTarefas);

interface Lista {
  tasks: Tarefa[];
}

interface CorpoErro {
  erro: string;
  detalhes?: unknown;
}

interface Criacao {
  id?: string;
  title?: string;
  area_id?: string | null;
  project_id?: string | null;
  inbox?: boolean;
  pinned?: boolean;
  due_at?: string | null;
  recurrence?: string | null;
}

interface LinhaOcorrencia {
  id: string;
  title: string;
  series_idx: number;
  due_at: string | null;
  recurrence: string | null;
  status: string;
  completed_at: string | null;
  deleted_at: string | null;
}

async function inserirArea(): Promise<string> {
  const id = uuidv7();
  await env.DB.prepare("INSERT INTO areas (id, name, sort, created_at, updated_at, deleted_at) VALUES (?, ?, 0, ?, ?, NULL)").bind(id, "Área de teste", TS, TS).run();
  return id;
}

async function inserirProjeto(areaId: string | null): Promise<string> {
  const id = uuidv7();
  await env.DB.prepare("INSERT INTO projects (id, name, area_id, notes, archived, created_at, updated_at, deleted_at) VALUES (?, ?, ?, '', 0, ?, ?, NULL)").bind(id, "Projeto de teste", areaId, TS, TS).run();
  return id;
}

async function deletarLinha(tabela: "areas" | "projects", id: string): Promise<void> {
  await env.DB.prepare(`UPDATE ${tabela} SET deleted_at = ? WHERE id = ?`).bind(TS, id).run();
}

async function criarTarefa(dados: Criacao = {}): Promise<Tarefa> {
  const resposta = await app.request("/v1/tasks", { method: "POST", body: JSON.stringify({ title: "Tarefa de teste", id: uuidv7(), ...dados }) }, env);
  expect(resposta.status).toBe(201);
  return (await resposta.json()) as Tarefa;
}

async function concluir(id: string): Promise<Tarefa> {
  const resposta = await app.request(`/v1/tasks/${id}/complete`, { method: "POST" }, env);
  expect(resposta.status).toBe(200);
  return (await resposta.json()) as Tarefa;
}

async function excluir(id: string): Promise<Response> {
  return app.request(`/v1/tasks/${id}`, { method: "DELETE" }, env);
}

async function erroDe(resposta: Response): Promise<CorpoErro> {
  return (await resposta.json()) as CorpoErro;
}

function emOrdemDeCriacao(tarefas: Tarefa[]): string[] {
  return [...tarefas]
    .sort((a, b) => (a.created_at === b.created_at ? (a.id < b.id ? -1 : 1) : a.created_at < b.created_at ? -1 : 1))
    .map((tarefa) => tarefa.id);
}

async function idsDaVista(consulta: string): Promise<string[]> {
  const resposta = await app.request(`/v1/tasks?${consulta}`, { method: "GET" }, env);
  expect(resposta.status).toBe(200);
  return ((await resposta.json()) as Lista).tasks.map((tarefa) => tarefa.id);
}

beforeEach(limparBanco);

describe("POST /v1/tasks", () => {
  it("cria com só id e título aplicando os padrões", async () => {
    const id = uuidv7();
    const resposta = await app.request("/v1/tasks", { method: "POST", body: JSON.stringify({ id, title: "Comprar café" }) }, env);
    expect(resposta.status).toBe(201);
    const tarefa = (await resposta.json()) as Tarefa;
    expect(tarefa).toMatchObject({
      id,
      title: "Comprar café",
      notes: "",
      area_id: null,
      project_id: null,
      inbox: true,
      pinned: false,
      due_at: null,
      recurrence: null,
      series_id: null,
      series_idx: null,
      status: "open",
      completed_at: null,
      deleted_at: null,
    });
    expect(tarefa.created_at).toBe(tarefa.updated_at);
    expect(tarefa.created_at).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  });

  it("cria recorrente com series_id igual ao próprio id e series_idx 0", async () => {
    const tarefa = await criarTarefa({ recurrence: "weekly:SUN" });
    expect(tarefa.series_id).toBe(tarefa.id);
    expect(tarefa.series_idx).toBe(0);
  });

  it("recusa id duplicado com 409 conflito", async () => {
    const tarefa = await criarTarefa();
    const resposta = await app.request("/v1/tasks", { method: "POST", body: JSON.stringify({ id: tarefa.id, title: "Outra" }) }, env);
    expect(resposta.status).toBe(409);
    expect(await erroDe(resposta)).toEqual({ erro: "conflito" });
  });

  it("recusa referências inexistentes com 400 referencia_invalida", async () => {
    for (const campo of ["area_id", "project_id"] as const) {
      const resposta = await app.request("/v1/tasks", { method: "POST", body: JSON.stringify({ id: uuidv7(), title: "T", [campo]: uuidv7() }) }, env);
      expect(resposta.status).toBe(400);
      expect(await erroDe(resposta)).toEqual({ erro: "referencia_invalida", detalhes: { campo } });
    }
  });

  it("recusa corpo com chave desconhecida com detalhes e corpo que não é JSON", async () => {
    const desconhecido = await app.request("/v1/tasks", { method: "POST", body: JSON.stringify({ id: uuidv7(), title: "T", status: "done" }) }, env);
    expect(desconhecido.status).toBe(400);
    const corpo = await erroDe(desconhecido);
    expect(corpo.erro).toBe("corpo_invalido");
    expect(corpo.detalhes).toBeDefined();
    const bruto = await app.request("/v1/tasks", { method: "POST", body: "isto não é json" }, env);
    expect(bruto.status).toBe(400);
    expect(await erroDe(bruto)).toEqual({ erro: "corpo_invalido" });
  });
});

describe("GET /v1/tasks?view=inbox", () => {
  it("devolve só as abertas da inbox, sem concluídas nem deletadas, em ordem de criação", async () => {
    const primeira = await criarTarefa();
    const segunda = await criarTarefa();
    const concluida = await criarTarefa();
    await concluir(concluida.id);
    await criarTarefa({ inbox: false });
    const deletada = await criarTarefa();
    await excluir(deletada.id);
    expect(await idsDaVista("view=inbox")).toEqual(emOrdemDeCriacao([primeira, segunda]));
  });
});

describe("GET /v1/tasks?view=today", () => {
  it("inclui atrasadas, vencidas hoje e fixadas, na ordem, e exclui o resto", async () => {
    const agora = Date.now();
    const inicioHoje = inicioDoDiaLocal(agora, TZ);
    const partes = partesLocais(agora, TZ);
    const atrasada = await criarTarefa({ due_at: paraIso(inicioHoje - MS_DIA) });
    const hojeComHora = await criarTarefa({ due_at: paraIso(localParaMs({ ano: partes.ano, mes: partes.mes, dia: partes.dia, hora: 10 }, TZ)) });
    const hojeSemHora = await criarTarefa({ due_at: paraIso(inicioHoje) });
    const fixada = await criarTarefa({ pinned: true });
    await criarTarefa({ due_at: paraIso(inicioHoje + MS_DIA) });
    const concluida = await criarTarefa({ due_at: paraIso(inicioHoje + MS_HORA) });
    await concluir(concluida.id);
    const deletada = await criarTarefa({ due_at: paraIso(inicioHoje + MS_HORA) });
    await excluir(deletada.id);
    await criarTarefa();
    expect(await idsDaVista("view=today&tz=-180")).toEqual([atrasada.id, hojeSemHora.id, hojeComHora.id, fixada.id]);
  });

  it("tz muda o fim do dia que separa Hoje e rejeita tz fora da faixa", async () => {
    const agora = Date.now();
    const fimUtc = fimDoDiaLocal(agora, 0);
    const fimSp = fimDoDiaLocal(agora, TZ);
    if (fimSp > fimUtc) {
      const limite = await criarTarefa({ due_at: paraIso(fimUtc + MS_HORA) });
      expect(await idsDaVista("view=today&tz=0")).toEqual([]);
      expect(await idsDaVista("view=today")).toEqual([limite.id]);
    } else {
      const limite = await criarTarefa({ due_at: paraIso(fimUtc - MS_HORA) });
      expect(await idsDaVista("view=today&tz=0")).toEqual([limite.id]);
      expect(await idsDaVista("view=today")).toEqual([]);
    }
    const resposta = await app.request("/v1/tasks?view=today&tz=999", { method: "GET" }, env);
    expect(resposta.status).toBe(400);
    expect(await erroDe(resposta)).toHaveProperty("erro", "consulta_invalida");
  });
});

describe("GET /v1/tasks?view=area:", () => {
  it("inclui a tarefa da área direta e a herdada do projeto, deixando de herdar quando o projeto é deletado", async () => {
    const areaA = await inserirArea();
    const areaB = await inserirArea();
    const projeto = await inserirProjeto(areaA);
    const direta = await criarTarefa({ area_id: areaA });
    const herdada = await criarTarefa({ project_id: projeto });
    await criarTarefa({ area_id: areaB });
    expect(await idsDaVista(`view=area:${areaA}`)).toEqual(emOrdemDeCriacao([direta, herdada]));
    await deletarLinha("projects", projeto);
    expect(await idsDaVista(`view=area:${areaA}`)).toEqual([direta.id]);
  });

  it("responde 404 para área inexistente ou deletada", async () => {
    const area = await inserirArea();
    await deletarLinha("areas", area);
    for (const id of [area, uuidv7()]) {
      const resposta = await app.request(`/v1/tasks?view=area:${id}`, { method: "GET" }, env);
      expect(resposta.status).toBe(404);
      expect(await erroDe(resposta)).toEqual({ erro: "nao_encontrado" });
    }
  });
});

describe("GET /v1/tasks?view=project:", () => {
  it("devolve só as tarefas do projeto e responde 404 para projeto inexistente ou deletado", async () => {
    const projeto = await inserirProjeto(null);
    const outro = await inserirProjeto(null);
    const dentro = await criarTarefa({ project_id: projeto });
    await criarTarefa({ project_id: outro });
    expect(await idsDaVista(`view=project:${projeto}`)).toEqual([dentro.id]);
    await deletarLinha("projects", projeto);
    const resposta = await app.request(`/v1/tasks?view=project:${projeto}`, { method: "GET" }, env);
    expect(resposta.status).toBe(404);
    expect(await erroDe(resposta)).toEqual({ erro: "nao_encontrado" });
    const inexistente = await app.request(`/v1/tasks?view=project:${uuidv7()}`, { method: "GET" }, env);
    expect(inexistente.status).toBe(404);
  });
});

describe("GET /v1/tasks sem consulta válida", () => {
  it("responde 400 consulta_invalida", async () => {
    for (const consulta of ["", "?view=", "?view=hoje", "?view=area:nao-uuid", "?view=inbox&outro=1", "?view=inbox&tz=abc"]) {
      const resposta = await app.request(`/v1/tasks${consulta}`, { method: "GET" }, env);
      expect(resposta.status).toBe(400);
      expect(await erroDe(resposta)).toHaveProperty("erro", "consulta_invalida");
    }
  });
});

describe("PATCH /v1/tasks/:id", () => {
  it("muda só os campos enviados, mantém os demais e adianta updated_at", async () => {
    const area = await inserirArea();
    const tarefa = await criarTarefa({ title: "Original", due_at: paraIso(inicioDoDiaLocal(Date.now(), TZ)) });
    const resposta = await app.request(`/v1/tasks/${tarefa.id}`, { method: "PATCH", body: JSON.stringify({ title: "Atualizada", pinned: true, area_id: area }) }, env);
    expect(resposta.status).toBe(200);
    const atualizada = (await resposta.json()) as Tarefa;
    expect(atualizada.title).toBe("Atualizada");
    expect(atualizada.pinned).toBe(true);
    expect(atualizada.area_id).toBe(area);
    expect(atualizada.notes).toBe("");
    expect(atualizada.due_at).toBe(tarefa.due_at);
    expect(atualizada.inbox).toBe(true);
    expect(atualizada.recurrence).toBeNull();
    expect(atualizada.series_id).toBeNull();
    expect(atualizada.series_idx).toBeNull();
    expect(atualizada.status).toBe("open");
    expect(atualizada.updated_at > tarefa.updated_at).toBe(true);
  });

  it("define a série ao ganhar recorrência e limpa a série com recurrence null", async () => {
    const tarefa = await criarTarefa();
    const comRecorrencia = (await (await app.request(`/v1/tasks/${tarefa.id}`, { method: "PATCH", body: JSON.stringify({ recurrence: "daily" }) }, env)).json()) as Tarefa;
    expect(comRecorrencia.recurrence).toBe("daily");
    expect(comRecorrencia.series_id).toBe(tarefa.id);
    expect(comRecorrencia.series_idx).toBe(0);
    const semRecorrencia = (await (await app.request(`/v1/tasks/${tarefa.id}`, { method: "PATCH", body: JSON.stringify({ recurrence: null }) }, env)).json()) as Tarefa;
    expect(semRecorrencia.recurrence).toBeNull();
    expect(semRecorrencia.series_id).toBeNull();
    expect(semRecorrencia.series_idx).toBeNull();
  });

  it("responde 400 para corpo vazio, campo desconhecido e id malformado, e 404 para id inexistente", async () => {
    const tarefa = await criarTarefa();
    const vazio = await app.request(`/v1/tasks/${tarefa.id}`, { method: "PATCH", body: JSON.stringify({}) }, env);
    expect(vazio.status).toBe(400);
    expect(await erroDe(vazio)).toHaveProperty("erro", "corpo_invalido");
    const desconhecido = await app.request(`/v1/tasks/${tarefa.id}`, { method: "PATCH", body: JSON.stringify({ status: "done" }) }, env);
    expect(desconhecido.status).toBe(400);
    expect((await erroDe(desconhecido)).erro).toBe("corpo_invalido");
    const malformado = await app.request("/v1/tasks/nao-uuid", { method: "PATCH", body: JSON.stringify({ title: "X" }) }, env);
    expect(malformado.status).toBe(400);
    expect(await erroDe(malformado)).toEqual({ erro: "parametro_invalido" });
    const inexistente = await app.request(`/v1/tasks/${uuidv7()}`, { method: "PATCH", body: JSON.stringify({ title: "X" }) }, env);
    expect(inexistente.status).toBe(404);
    expect(await erroDe(inexistente)).toEqual({ erro: "nao_encontrado" });
  });
});

describe("DELETE /v1/tasks/:id", () => {
  it("faz soft delete, some das vistas, vira 404 e mantém a linha com deleted_at", async () => {
    const tarefa = await criarTarefa();
    const resposta = await excluir(tarefa.id);
    expect(resposta.status).toBe(204);
    expect(await idsDaVista("view=inbox")).toEqual([]);
    const patch = await app.request(`/v1/tasks/${tarefa.id}`, { method: "PATCH", body: JSON.stringify({ title: "X" }) }, env);
    expect(patch.status).toBe(404);
    expect((await excluir(tarefa.id)).status).toBe(404);
    const complete = await app.request(`/v1/tasks/${tarefa.id}/complete`, { method: "POST" }, env);
    expect(complete.status).toBe(404);
    const reopen = await app.request(`/v1/tasks/${tarefa.id}/reopen`, { method: "POST" }, env);
    expect(reopen.status).toBe(404);
    const linha = await env.DB.prepare("SELECT deleted_at FROM tasks WHERE id = ?").bind(tarefa.id).first<{ deleted_at: string | null }>();
    expect(linha?.deleted_at ?? null).not.toBeNull();
  });
});

describe("POST /v1/tasks/:id/complete", () => {
  it("conclui com status done, completed_at preenchido e updated_at adiantado", async () => {
    const tarefa = await criarTarefa();
    const concluida = await concluir(tarefa.id);
    expect(concluida.status).toBe("done");
    expect(concluida.completed_at).not.toBeNull();
    expect(concluida.updated_at >= tarefa.updated_at).toBe(true);
  });

  it("conclui a recorrente do seed e gera a ocorrência do domingo seguinte", async () => {
    await criarTarefa({ id: ID_SEED, title: "Revisão semanal", inbox: false, due_at: "2026-12-20T12:00:00.000Z", recurrence: "weekly:SUN" });
    const concluida = await concluir(ID_SEED);
    expect(concluida.status).toBe("done");
    expect(concluida.due_at).toBe("2026-12-20T12:00:00.000Z");
    const linha = await env.DB.prepare("SELECT id, title, series_idx, due_at, recurrence, status, completed_at, deleted_at FROM tasks WHERE series_id = ? AND series_idx = 1").bind(ID_SEED).first<LinhaOcorrencia>();
    expect(linha).toEqual({
      id: idOcorrencia(ID_SEED, 1),
      title: "Revisão semanal",
      series_idx: 1,
      due_at: "2026-12-27T12:00:00.000Z",
      recurrence: "weekly:SUN",
      status: "open",
      completed_at: null,
      deleted_at: null,
    });
    expect((await concluir(ID_SEED)).status).toBe("done");
    const contagem = await env.DB.prepare("SELECT COUNT(*) AS n FROM tasks WHERE series_id = ?").bind(ID_SEED).first<{ n: number }>();
    expect(contagem?.n).toBe(2);
  });

  it("responde 404 para id inexistente", async () => {
    const resposta = await app.request(`/v1/tasks/${uuidv7()}/complete`, { method: "POST" }, env);
    expect(resposta.status).toBe(404);
  });
});

describe("POST /v1/tasks/:id/complete recorrente sem vencimento", () => {
  it("gera a próxima ocorrência a partir do instante de conclusão", async () => {
    const tarefa = await criarTarefa({ recurrence: "daily" });
    const concluida = await concluir(tarefa.id);
    const linha = await env.DB.prepare("SELECT due_at FROM tasks WHERE series_id = ? AND series_idx = 1").bind(tarefa.id).first<{ due_at: string | null }>();
    const due = linha?.due_at ?? null;
    expect(due).not.toBeNull();
    expect(concluida.completed_at).not.toBeNull();
    if (due === null || concluida.completed_at === null) return;
    expect(doIso(due) ?? 0).toBeGreaterThan(doIso(concluida.completed_at) ?? 0);
  });
});

describe("POST /v1/tasks/:id/reopen", () => {
  it("reabre com completed_at nulo e preserva a ocorrência seguinte", async () => {
    const tarefa = await criarTarefa({ recurrence: "daily" });
    await concluir(tarefa.id);
    const resposta = await app.request(`/v1/tasks/${tarefa.id}/reopen`, { method: "POST" }, env);
    expect(resposta.status).toBe(200);
    const reaberta = (await resposta.json()) as Tarefa;
    expect(reaberta.status).toBe("open");
    expect(reaberta.completed_at).toBeNull();
    const contagem = await env.DB.prepare("SELECT COUNT(*) AS n FROM tasks WHERE series_id = ?").bind(tarefa.id).first<{ n: number }>();
    expect(contagem?.n).toBe(2);
    const proxima = await env.DB.prepare("SELECT status FROM tasks WHERE series_id = ? AND series_idx = 1").bind(tarefa.id).first<{ status: string }>();
    expect(proxima?.status).toBe("open");
  });

  it("reabrir tarefa já aberta devolve 200 sem mudar nada", async () => {
    const tarefa = await criarTarefa();
    const resposta = await app.request(`/v1/tasks/${tarefa.id}/reopen`, { method: "POST" }, env);
    expect(resposta.status).toBe(200);
    const reaberta = (await resposta.json()) as Tarefa;
    expect(reaberta.status).toBe("open");
    expect(reaberta.completed_at).toBeNull();
    expect(reaberta.updated_at).toBe(tarefa.updated_at);
  });

  it("responde 404 para id inexistente", async () => {
    const resposta = await app.request(`/v1/tasks/${uuidv7()}/reopen`, { method: "POST" }, env);
    expect(resposta.status).toBe(404);
  });
});
