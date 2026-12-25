import { analisarCaptura, diaLocal, paraIso, uuidv7 } from "@anota/shared";
import { env } from "cloudflare:test";
import { beforeEach, describe, expect, test } from "vitest";
import { criarAlexa } from "./alexa";
import { RAIZ_AMAZON, certificadoConfiavel, criarVerificador, urlDaCadeia } from "./alexaAssinatura";
import { dinheiroFalado, horaFalada, itensFalados, numerosFalados } from "./falado";
import { app } from "./index";
import fixture from "./testes/alexa.json";
import { limparBanco } from "./testes/banco";
import modelo from "../../alexa/modelo.json";

const SKILL = "amzn1.ask.skill.teste";
const URL_CADEIA = "https://s3.amazonaws.com/echo.api/echo-api-cert.pem";
const NAQUELE = Date.parse("2026-12-24T12:00:30Z");
const comSkill = { ...env, ALEXA_SKILL_ID: SKILL } as Cloudflare.Env;
const aceita = criarAlexa(() => Promise.resolve(true));

interface Resposta {
  response: { outputSpeech?: { text: string }; shouldEndSession?: boolean };
}

function pedido(tipo: string, intencao?: string, slots: Record<string, string> = {}, skill = SKILL): string {
  return JSON.stringify({
    version: "1.0",
    session: { new: true, application: { applicationId: skill } },
    request: { type: tipo, timestamp: paraIso(Date.now()), ...(intencao === undefined ? {} : { intent: { name: intencao, slots: Object.fromEntries(Object.entries(slots).map(([k, value]) => [k, { name: k, value }])) } }) },
  });
}

async function dizer(intencao: string, slots: Record<string, string> = {}): Promise<{ texto: string; fim: boolean }> {
  const r = await aceita.request("/", { method: "POST", body: pedido("IntentRequest", intencao, slots) }, comSkill);
  expect(r.status).toBe(200);
  const { response } = await r.json<Resposta>();
  return { texto: response.outputSpeech?.text ?? "", fim: response.shouldEndSession ?? false };
}

const criarConta = (id: string, name: string) => env.DB.prepare("INSERT INTO accounts (id, name, sort, archived, created_at, updated_at) VALUES (?, ?, 0, 0, ?, ?)").bind(id, name, paraIso(1), paraIso(1)).run();
const criarCategoria = (id: string, name: string) => env.DB.prepare("INSERT INTO categories (id, name, sort, created_at, updated_at) VALUES (?, ?, 0, ?, ?)").bind(id, name, paraIso(1), paraIso(1)).run();

beforeEach(limparBanco);

describe("assinatura da Alexa", () => {
  const verificar = (cadeia: keyof typeof fixture.cadeias, opcoes: { corpo?: string; assinatura?: string; url?: string; agora?: number } = {}) =>
    criarVerificador({ raiz: fixture.raiz, buscar: () => Promise.resolve(fixture.cadeias[cadeia]), agora: () => opcoes.agora ?? NAQUELE })(
      new Headers({ SignatureCertChainUrl: opcoes.url ?? URL_CADEIA, "Signature-256": opcoes.assinatura ?? fixture.assinaturas[cadeia] }),
      opcoes.corpo ?? fixture.corpo,
      "2026-12-24T12:00:00Z",
    );

  test("aceita o pedido assinado por uma cadeia que chega à raiz", async () => {
    expect(await verificar("boa")).toBe(true);
  });

  test.each(["dominio", "vencida", "forjada", "alheia", "incompleta"] as const)("recusa a cadeia %s", async (cadeia) => {
    expect(certificadoConfiavel(fixture.cadeias[cadeia], fixture.raiz, NAQUELE)).toBeNull();
    expect(await verificar(cadeia)).toBe(false);
  });

  test("recusa corpo alterado, assinatura trocada, pedido velho e cadeia de teste contra a raiz da Amazon", async () => {
    expect(await verificar("boa", { corpo: fixture.corpo.replace("ação", "acao") })).toBe(false);
    expect(await verificar("boa", { assinatura: "AAAA" })).toBe(false);
    expect(await verificar("boa", { agora: NAQUELE + 150_000 })).toBe(false);
    expect(await verificar("boa", { url: "https://exemplo.com/echo.api/x.pem" })).toBe(false);
    expect(certificadoConfiavel(fixture.cadeias.boa, RAIZ_AMAZON, NAQUELE)).toBeNull();
  });

  test("só busca certificado no endereço da Amazon", () => {
    expect(urlDaCadeia("https://s3.amazonaws.com:443/echo.api/../echo.api/echo-api-cert.pem#x")).toBe(URL_CADEIA);
    expect(urlDaCadeia("HTTPS://S3.amazonaws.com/echo.api//echo-api-cert.pem")).toBe(URL_CADEIA);
    for (const ruim of ["http://s3.amazonaws.com/echo.api/a.pem", "https://notamazon.com/echo.api/a.pem", "https://s3.amazonaws.com/EcHo.aPi/a.pem", "https://s3.amazonaws.com/invalid.path/a.pem", "https://s3.amazonaws.com:563/echo.api/a.pem", "https://s3.amazonaws.com/echo.api/../fora/a.pem", "x"]) expect(urlDaCadeia(ruim)).toBeNull();
  });
});

describe("porta de entrada", () => {
  test("sem skill configurada a rota não existe", async () => {
    const r = await app.request("/v1/alexa", { method: "POST", body: pedido("LaunchRequest") }, { ...env, ALEXA_SKILL_ID: undefined });
    expect(r.status).toBe(404);
  });

  test("recusa outra skill e pedido sem assinatura, sem gravar nada", async () => {
    expect((await aceita.request("/", { method: "POST", body: pedido("IntentRequest", "AnotarIntent", { tarefa: "x" }, "outra") }, comSkill)).status).toBe(400);
    expect((await app.request("/v1/alexa", { method: "POST", body: pedido("IntentRequest", "AnotarIntent", { tarefa: "x" }) }, comSkill)).status).toBe(400);
    expect((await app.request("/v1/alexa", { method: "POST", body: "{" }, comSkill)).status).toBe(400);
    expect(await env.DB.prepare("SELECT COUNT(*) AS n FROM tasks").first("n")).toBe(0);
  });

  test("o resto da API continua pedindo o token", async () => {
    expect((await app.request("/v1/tasks?view=today", {}, comSkill)).status).toBe(401);
  });

  test("abrir pergunta e deixa a conversa aberta", async () => {
    const r = await aceita.request("/", { method: "POST", body: pedido("LaunchRequest") }, comSkill);
    expect((await r.json<Resposta>()).response.shouldEndSession).toBe(false);
  });
});

describe("o que a Alexa faz", () => {
  test("anota com data e hora faladas", async () => {
    const { texto, fim } = await dizer("AnotarIntent", { tarefa: "ligar para o síndico amanhã às nove e meia" });
    expect(texto).toBe("Anotado: ligar para o síndico, amanhã às 9 e 30.");
    expect(fim).toBe(true);
    const t = await env.DB.prepare("SELECT title, due_at FROM tasks").first<{ title: string; due_at: string }>();
    expect(t).toEqual({ title: "ligar para o síndico", due_at: analisarCaptura("x amanhã 9h30", Date.now(), -180).due_at });
  });

  test("lê o hoje e conclui pelo nome, perguntando quando há duas", async () => {
    expect((await dizer("HojeIntent")).texto).toBe("Nada para hoje.");
    await dizer("AnotarIntent", { tarefa: "pagar luz hoje" });
    await dizer("AnotarIntent", { tarefa: "pagar água hoje" });
    expect((await dizer("HojeIntent")).texto).toBe("Você tem 2 tarefas: pagar luz e pagar água.");
    expect((await dizer("ConcluirIntent", { tarefa: "pagar" })).fim).toBe(false);
    expect((await dizer("ConcluirIntent", { tarefa: "agua" })).texto).toBe("Concluída: pagar água.");
    expect((await dizer("HojeIntent")).texto).toBe("Você tem uma tarefa: pagar luz.");
    expect((await dizer("ConcluirIntent", { tarefa: "dentista" })).texto).toContain("Não achei");
  });

  test("lança o gasto falado por extenso na categoria e na conta de costume", async () => {
    expect((await dizer("GastarIntent", { gasto: "45 no mercado" })).texto).toContain("Crie uma conta");
    const conta = uuidv7(), categoria = uuidv7();
    await criarConta(conta, "Corrente");
    await criarCategoria(categoria, "Mercado");
    expect((await dizer("GastarIntent", { gasto: "quarenta e cinco e noventa no mercado" })).texto).toBe("Lançado: 45 reais e 90 centavos, mercado, Corrente.");
    const l = await env.DB.prepare("SELECT kind, amount_cents, category_id, account_id, day FROM transactions").first();
    expect(l).toEqual({ kind: "expense", amount_cents: 4590, category_id: categoria, account_id: conta, day: diaLocal(Date.now(), -180) });
    expect((await dizer("ReceberIntent", { entrada: "mil e duzentos de salário" })).texto).toBe("Lançado: 1200 reais, salário, Corrente.");
    expect((await dizer("GastarIntent", { gasto: "no mercado" })).fim).toBe(false);
  });

  test("põe na lista, lê a lista e soma a água", async () => {
    expect((await dizer("ComprarIntent", { itens: "leite e dois quilos de arroz" })).texto).toBe("Na lista: leite e 2 kg de arroz.");
    expect((await dizer("ListaIntent")).texto).toBe("Na lista: leite e arroz.");
    await dizer("AguaIntent");
    expect((await dizer("AguaIntent", { ml: "500" })).texto).toBe("Mais 500 mililitros. Hoje são 0,75 litros.");
    expect((await dizer("AguaIntent", { ml: "?" })).fim).toBe(false);
  });

  test("todo intent do modelo tem resposta própria", async () => {
    for (const { name } of modelo.interactionModel.languageModel.intents) {
      const { texto } = await dizer(name);
      expect(texto.startsWith("Não entendi"), name).toBe(name === "AMAZON.FallbackIntent");
    }
  });
});

describe("números falados", () => {
  test.each([
    ["quarenta e cinco no mercado", "45 no mercado"],
    ["cento e vinte e três e cinquenta", "123 e 50"],
    ["dois mil e quinhentos de aluguel", "2500 de aluguel"],
    ["mil trezentos e dez", "1310"],
    ["45 no mercado", "45 no mercado"],
    ["um café", "um café"],
    ["vinte e um", "21"],
  ])("%s", (entrada, saida) => {
    expect(numerosFalados(entrada)).toBe(saida);
  });

  test.each([
    ["reunião amanhã às três da tarde", "reunião amanhã 15h"],
    ["reunião amanhã às 9 horas", "reunião amanhã 9h"],
    ["reunião amanhã nove horas", "reunião amanhã 9h"],
    ["reunião sexta à uma da tarde", "reunião sexta 13h"],
    ["reunião hoje às vinte e uma horas", "reunião hoje 21h"],
    ["almoço amanhã ao meio-dia", "almoço amanhã 12h"],
    ["ir às compras", "ir às compras"],
    ["comprar pão", "comprar pão"],
  ])("%s", (entrada, saida) => {
    expect(horaFalada(entrada)).toBe(saida);
  });

  test("itens e dinheiro", () => {
    expect(itensFalados("três litros de leite e café")).toBe("3 l de leite, café");
    expect(dinheiroFalado(100)).toBe("1 real");
    expect(dinheiroFalado(5)).toBe("5 centavos");
    expect(dinheiroFalado(-1250)).toBe("menos 12 reais e 50 centavos");
  });
});
