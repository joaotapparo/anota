import { AlvoSchema, FaseSchema, MundoSchema, RequisitoSchema, VagaSchema, uuidv7, type Fase, type Requisito, type SyncPush, type Vaga } from "@anota/shared";
import { env } from "cloudflare:test";
import { beforeEach, describe, expect, test } from "vitest";
import { idDe, lerCsv, montarSql, type PlanoDeCarreira } from "../scripts/carreira-sql.mjs";
import { app } from "./index";
import { limparBanco } from "./testes/banco";

const chamar = (caminho: string, method = "GET", corpo?: unknown) =>
  app.request(caminho, { method, headers: { Authorization: "Bearer token-de-teste", "content-type": "application/json" }, ...(corpo === undefined ? {} : { body: JSON.stringify(corpo) }) }, env);
const puxar = async () => (await chamar("/v1/sync")).json<SyncPush>();

const CSV = 'slug,empresa,vaga,data_envio,data_entrevista,url\naurora,Aurora Pay,"Segurança, pleno",,,https://exemplo.com/1\nnorte,Norte Frete,Júnior,2027-01-04,,\n';
const PLANO: PlanoDeCarreira = {
  mundos: [
    {
      chave: "t1", nome: "jan a mar", titulo: "mostrar", inicio: "2027-01-01", fim: "2027-03-31", pronto: "d'água",
      fases: [
        { chave: "a1", nome: "currículo", prazo: "2027-01-02", feita: "2027-01-02", tarefas: [{ chave: "escrever", nome: "escrever" }] },
        { chave: "a2", nome: "primeiras vagas", prazo: "2027-01-22", tarefas: [{ chave: "aurora", nome: "Aurora Pay", vaga: "aurora" }, { chave: "estudos", nome: "estudos", alvo: 3 }] },
        { chave: "a3", nome: "entrevistas", prazo: "2027-03-31", troca: "interviews", tarefas: [{ chave: "e", nome: "entrevistas", alvo: 4, conta: "interviews" }] },
      ],
    },
  ],
  vagas: { aurora: { nota: 8.5, prazo: "2027-01-20", requisitos: ["android"] } },
  requisitos: [{ chave: "android", nome: "Android", vagas: 9, nivel: 1 }],
  alvos: [{ chave: "semana", tipo: "weekly", nome: "por semana", valor: 60 }],
};
const importar = async (plano = PLANO, csv = CSV) => env.DB.batch(montarSql(plano, lerCsv(csv)).map((s) => env.DB.prepare(s)));

beforeEach(limparBanco);

describe("carreira", () => {
  test("a importação gera linhas válidas para o sync", async () => {
    await importar();
    const p = await puxar();
    for (const m of p.career_worlds) MundoSchema.parse(m);
    for (const f of p.career_phases) FaseSchema.parse(f);
    for (const v of p.career_jobs) VagaSchema.parse(v);
    for (const r of p.career_requirements) RequisitoSchema.parse(r);
    for (const a of p.career_goals) AlvoSchema.parse(a);
    expect([p.career_worlds, p.career_phases, p.career_jobs, p.career_requirements, p.career_goals].map((l) => l.length)).toEqual([1, 3, 2, 1, 1]);
    expect(p.career_jobs.find((v) => v.id === idDe("vaga", "norte"))).toMatchObject({ stage: "sent", sent_on: "2027-01-04", score: null });
    expect(p.career_jobs.find((v) => v.id === idDe("vaga", "aurora"))).toMatchObject({ role: "Segurança, pleno", requirement_ids: [idDe("requisito", "android")] });
  });

  test("importar de novo atualiza o conteúdo e nunca apaga o que foi marcado", async () => {
    await importar();
    const [a1, a2, aurora, android] = [idDe("fase", "a1"), idDe("fase", "a2"), idDe("vaga", "aurora"), idDe("requisito", "android")];
    await chamar(`/v1/carreira/fases/${a2}`, "PATCH", { progress: { estudos: 2 } });
    await chamar(`/v1/carreira/fases/${a1}`, "PATCH", { done_on: null });
    await chamar(`/v1/carreira/vagas/${aurora}`, "PATCH", { stage: "interview", sent_on: "2027-01-05", interviewed_on: "2027-01-09" });
    await chamar(`/v1/carreira/requisitos/${android}`, "PATCH", { level: 2 });
    const antes = await puxar();
    await importar();
    const igual = await puxar();
    expect({ ...igual, cursor: "" }).toEqual({ ...antes, cursor: "" });

    const outro = structuredClone(PLANO);
    const mundo = outro.mundos[0]!;
    mundo.fases[1]!.nome = "vagas de janeiro";
    mundo.fases.pop();
    await importar(outro, CSV.replace(",,,https", ",2027-01-06,,https"));
    const p = await puxar();
    expect(p.career_phases.find((f) => f.id === a2)).toMatchObject({ title: "vagas de janeiro", progress: { estudos: 2 } });
    expect(p.career_phases.find((f) => f.id === a1)?.done_on).toBeNull();
    expect(p.career_phases.find((f) => f.id === idDe("fase", "a3"))?.deleted_at).not.toBeNull();
    expect(p.career_jobs.find((v) => v.id === aurora)).toMatchObject({ stage: "interview", sent_on: "2027-01-05" });
    expect(p.career_requirements[0]?.level).toBe(2);
  });

  test("recusa plano que cita vaga, requisito ou dia que não existe", () => {
    const quebrar = (mudar: (p: PlanoDeCarreira) => void) => {
      const p = structuredClone(PLANO);
      mudar(p);
      return () => montarSql(p, lerCsv(CSV));
    };
    expect(quebrar((p) => (p.mundos[0]!.fases[1]!.tarefas[0]!.vaga = "sumiu"))).toThrow("sumiu");
    expect(quebrar((p) => (p.vagas.aurora!.requisitos = ["java"]))).toThrow("java");
    expect(quebrar((p) => (p.vagas.aurora!.prazo = "31 dez"))).toThrow("31 dez");
  });

  test("edita fase, vaga e requisito, com carimbo sempre crescente", async () => {
    await importar();
    const a2 = `/v1/carreira/fases/${idDe("fase", "a2")}`;
    const um = await (await chamar(a2, "PATCH", { progress: { estudos: 1 } })).json<Fase>();
    const dois = await (await chamar(a2, "PATCH", { compensated: 1 })).json<Fase>();
    expect(dois).toMatchObject({ progress: { estudos: 1 }, compensated: 1 });
    expect(dois.updated_at > um.updated_at).toBe(true);
    const vaga = await (await chamar(`/v1/carreira/vagas/${idDe("vaga", "aurora")}`, "PATCH", { stage: "sent", sent_on: "2027-01-05", interviewed_on: null })).json<Vaga>();
    expect(vaga).toMatchObject({ stage: "sent", company: "Aurora Pay" });
    expect((await (await chamar(`/v1/carreira/requisitos/${idDe("requisito", "android")}`, "PATCH", { level: 0 })).json<Requisito>()).level).toBe(0);
    expect((await puxar()).career_phases.find((f) => f.id === dois.id)).toEqual(dois);
  });

  test("recusa edição inválida", async () => {
    await importar();
    const vaga = `/v1/carreira/vagas/${idDe("vaga", "aurora")}`;
    expect((await chamar(vaga, "PATCH", { stage: "sent", sent_on: null, interviewed_on: null })).status).toBe(400);
    expect((await chamar(vaga, "PATCH", { company: "outra" })).status).toBe(400);
    expect((await chamar(`/v1/carreira/fases/${idDe("fase", "a1")}`, "PATCH", { compensated: 4 })).status).toBe(400);
    expect((await chamar(`/v1/carreira/requisitos/${uuidv7()}`, "PATCH", { level: 1 })).status).toBe(404);
    expect((await chamar("/v1/carreira/requisitos/1", "PATCH", { level: 1 })).status).toBe(400);
    expect((await app.request(vaga, { method: "PATCH" }, env)).status).toBe(401);
  });
});
