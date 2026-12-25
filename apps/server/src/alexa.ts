import {
  analisarCaptura,
  combina,
  contaHabitual,
  diaLocal,
  lerGasto,
  lerItens,
  paraIso,
  semAcento,
  uuidv7,
  type Categoria,
  type Conta,
  type ItemCompra,
  type Lancamento,
  type Tarefa,
} from "@anota/shared";
import { Hono } from "hono";
import { z } from "zod";
import { criarVerificador } from "./alexaAssinatura";
import { rotasCompras } from "./compras";
import { dinheiroFalado, horaFalada, itensFalados, numerosFalados } from "./falado";
import { rotasFinancas } from "./financas";
import { falha, type Env } from "./http";
import { rotasRegistros } from "./rotasRegistros";
import { rotasTarefas } from "./tarefas";

const FUSO = -180;
const COPO_ML = 250;
const MAX_CORPO = 20_000;
const MAX_LIDOS = 5;

const PedidoSchema = z.object({
  session: z.object({ new: z.boolean().default(true), application: z.object({ applicationId: z.string() }) }).optional(),
  context: z.object({ System: z.object({ application: z.object({ applicationId: z.string() }) }) }).optional(),
  request: z.object({
    type: z.string(),
    timestamp: z.string(),
    intent: z.object({ name: z.string(), slots: z.record(z.string(), z.object({ value: z.string().optional() })).default({}) }).optional(),
  }),
});

type Rotas = Pick<Hono<Env>, "request">;

interface Fala {
  texto: string;
  pergunta?: boolean;
}

class RespostaInesperada extends Error {}

async function chamar<T>(env: Cloudflare.Env, rotas: Rotas, caminho: string, corpo?: unknown, metodo = corpo === undefined ? "GET" : "POST"): Promise<T> {
  const init = corpo === undefined ? { method: metodo } : { method: metodo, headers: { "content-type": "application/json" }, body: JSON.stringify(corpo) };
  const resposta = await rotas.request(caminho, init, env);
  if (!resposta.ok) throw new RespostaInesperada(`${metodo} ${caminho}: ${resposta.status}`);
  return resposta.json<T>();
}

const lista = (itens: readonly string[]): string => (itens.length < 2 ? (itens[0] ?? "") : `${itens.slice(0, -1).join(", ")} e ${itens.at(-1) ?? ""}`);

function listaCurta(itens: readonly string[]): string {
  const sobra = itens.length - MAX_LIDOS;
  return sobra > 0 ? `${itens.slice(0, MAX_LIDOS).join(", ")} e mais ${sobra}` : lista(itens);
}

function quandoFalado(due_at: string, com_hora: boolean, agora: number): string {
  const instante = Date.parse(due_at);
  const dia = diaLocal(instante, FUSO), distancia = Math.round((Date.parse(dia) - Date.parse(diaLocal(agora, FUSO))) / 86_400_000);
  const nome = distancia === 0 ? "hoje" : distancia === 1 ? "amanhã" : new Date(`${dia}T12:00:00Z`).toLocaleDateString("pt-BR", { weekday: "long", timeZone: "UTC" });
  if (!com_hora) return nome;
  const local = new Date(instante + FUSO * 60_000);
  const minuto = local.getUTCMinutes();
  return `${nome} às ${local.getUTCHours()}${minuto === 0 ? " horas" : ` e ${minuto}`}`;
}

async function anotar(env: Cloudflare.Env, dito: string, agora: number): Promise<Fala> {
  const c = analisarCaptura(horaFalada(dito), agora, FUSO);
  await chamar(env, rotasTarefas, "/", { id: uuidv7(), title: c.title.slice(0, 500), due_at: c.due_at, inbox: c.inbox });
  return { texto: `Anotado: ${c.title}${c.due_at === null ? "" : `, ${quandoFalado(c.due_at, c.com_hora, agora)}`}.` };
}

async function hoje(env: Cloudflare.Env): Promise<Fala> {
  const { tasks } = await chamar<{ tasks: Tarefa[] }>(env, rotasTarefas, `/?view=today&tz=${FUSO}`);
  if (tasks.length === 0) return { texto: "Nada para hoje." };
  return { texto: `${tasks.length === 1 ? "Você tem uma tarefa" : `Você tem ${tasks.length} tarefas`}: ${listaCurta(tasks.map((t) => t.title))}.` };
}

async function concluir(env: Cloudflare.Env, dito: string): Promise<Fala> {
  const { results } = await env.DB.prepare("SELECT id, title FROM tasks WHERE status = 'open' AND deleted_at IS NULL ORDER BY due_at IS NULL, due_at, created_at").all<{ id: string; title: string }>();
  const exatas = results.filter((t) => semAcento(t.title) === semAcento(dito));
  const achadas = exatas.length > 0 ? exatas.slice(0, 1) : results.filter((t) => combina(t.title, dito));
  const [tarefa] = achadas;
  if (tarefa === undefined) return { texto: `Não achei nenhuma tarefa aberta com ${dito}.` };
  if (achadas.length > 1) return { texto: `Achei ${achadas.length}: ${listaCurta(achadas.map((t) => t.title))}. Diga concluir e o nome completo.`, pergunta: true };
  await chamar(env, rotasTarefas, `/${tarefa.id}/complete?tz=${FUSO}`, undefined, "POST");
  return { texto: `Concluída: ${tarefa.title}.` };
}

async function lancar(env: Cloudflare.Env, dito: string, agora: number): Promise<Fala> {
  const [contas, categorias, lancamentos] = await env.DB.batch([
    env.DB.prepare("SELECT id, name FROM accounts WHERE deleted_at IS NULL AND archived = 0 ORDER BY sort, name, id"),
    env.DB.prepare("SELECT id, name FROM categories WHERE deleted_at IS NULL"),
    env.DB.prepare("SELECT * FROM transactions WHERE deleted_at IS NULL AND kind = 'expense' ORDER BY day DESC, created_at DESC LIMIT 500"),
  ]);
  const vivas = (contas?.results ?? []) as unknown as Pick<Conta, "id" | "name">[], cats = (categorias?.results ?? []) as unknown as Pick<Categoria, "id" | "name">[];
  const g = lerGasto(numerosFalados(dito), cats, vivas, diaLocal(agora, FUSO));
  if (g === null) return { texto: "Não ouvi o valor. Diga, por exemplo: gastei 45 no mercado.", pergunta: true };
  const conta = g.account_id ?? contaHabitual((lancamentos?.results ?? []) as unknown as Lancamento[], g.category_id, vivas);
  if (conta === null) return { texto: "Crie uma conta na aba Dinheiro do Anota antes de lançar." };
  await chamar(env, rotasFinancas, "/lancamentos", { id: uuidv7(), account_id: conta, category_id: g.category_id, kind: g.kind, amount_cents: g.amount_cents, description: g.description, day: g.day });
  const categoria = cats.find((c) => c.id === g.category_id)?.name;
  const onde = categoria === undefined || semAcento(categoria) === semAcento(g.description) ? "" : `, em ${categoria}`;
  return { texto: `Lançado: ${dinheiroFalado(g.amount_cents)}, ${g.description}${onde}, ${vivas.find((c) => c.id === conta)?.name ?? ""}.` };
}

async function comprar(env: Cloudflare.Env, dito: string): Promise<Fala> {
  const itens = lerItens(itensFalados(dito)).filter((i) => i.title.trim() !== "").slice(0, 30);
  if (itens.length === 0) return { texto: "O que ponho na lista?", pergunta: true };
  for (const i of itens) await chamar(env, rotasCompras, "/", { id: uuidv7(), ...i });
  return { texto: `Na lista: ${lista(itens.map((i) => (i.quantity === "" ? i.title : `${i.quantity} de ${i.title}`)))}.` };
}

async function lerLista(env: Cloudflare.Env): Promise<Fala> {
  const { shopping_items } = await chamar<{ shopping_items: ItemCompra[] }>(env, rotasCompras, "/");
  const faltam = shopping_items.filter((i) => i.checked_at === null).map((i) => i.title);
  return { texto: faltam.length === 0 ? "A lista de compras está vazia." : `Na lista: ${lista(faltam)}.` };
}

async function beber(env: Cloudflare.Env, dito: string | undefined, agora: number): Promise<Fala> {
  const ml = dito === undefined ? COPO_ML : Number(dito);
  if (!Number.isInteger(ml) || ml <= 0 || ml > 5000) return { texto: "Diga quantos mililitros, até 5 mil.", pergunta: true };
  const dia = diaLocal(agora, FUSO);
  await chamar(env, rotasRegistros, "/", { id: uuidv7(), kind: "agua", value: ml, unit: "ml", day: dia, recorded_at: paraIso(agora) });
  const total = await env.DB.prepare("SELECT COALESCE(SUM(value), 0) AS ml FROM registros WHERE deleted_at IS NULL AND kind = 'agua' AND day = ?").bind(dia).first<{ ml: number }>();
  return { texto: `Mais ${ml} mililitros. Hoje são ${((total?.ml ?? ml) / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} litros.` };
}

const AJUDA = "Você pode dizer: anotar ligar para o síndico amanhã às nove. Gastei 45 no mercado. Pôr leite na lista de compras. Bebi água. Ou: o que tenho hoje.";

async function responder(env: Cloudflare.Env, intencao: string, slots: Record<string, { value?: string | undefined }>, agora: number): Promise<Fala> {
  const dito = (nome: string): string => (slots[nome]?.value ?? "").trim();
  const exigir = async (nome: string, falta: string, acao: (texto: string) => Promise<Fala>): Promise<Fala> => (dito(nome) === "" ? { texto: falta, pergunta: true } : acao(dito(nome)));
  switch (intencao) {
    case "AnotarIntent":
      return exigir("tarefa", "O que anoto? Diga anotar e a tarefa.", (t) => anotar(env, t, agora));
    case "ConcluirIntent":
      return exigir("tarefa", "Qual tarefa? Diga concluir e o nome.", (t) => concluir(env, t));
    case "GastarIntent":
      return exigir("gasto", "Quanto e em quê? Diga gastei e o valor.", (t) => lancar(env, t, agora));
    case "ReceberIntent":
      return exigir("entrada", "Quanto entrou? Diga recebi e o valor.", (t) => lancar(env, `recebi ${t}`, agora));
    case "ComprarIntent":
      return exigir("itens", "O que ponho na lista?", (t) => comprar(env, t));
    case "ListaIntent":
      return lerLista(env);
    case "HojeIntent":
      return hoje(env);
    case "AguaIntent":
      return beber(env, dito("ml") === "" ? undefined : dito("ml"), agora);
    case "AMAZON.HelpIntent":
      return { texto: AJUDA, pergunta: true };
    case "AMAZON.StopIntent":
    case "AMAZON.CancelIntent":
    case "AMAZON.NavigateHomeIntent":
      return { texto: "Até mais." };
    default:
      return { texto: `Não entendi. ${AJUDA}`, pergunta: true };
  }
}

export type Verificador = ReturnType<typeof criarVerificador>;

export function criarAlexa(verificar: Verificador): Hono<Env> {
  const rotas = new Hono<Env>();
  rotas.post("/", async (c) => {
    const skill = c.env.ALEXA_SKILL_ID ?? "";
    if (skill === "") return falha(c, 404, "nao_encontrado");
    const bruto = await c.req.text();
    if (bruto.length > MAX_CORPO) return falha(c, 400, "corpo_invalido");
    let json: unknown;
    try {
      json = JSON.parse(bruto);
    } catch {
      return falha(c, 400, "corpo_invalido");
    }
    const lido = PedidoSchema.safeParse(json);
    if (!lido.success) return falha(c, 400, "corpo_invalido");
    const { session, context, request } = lido.data;
    const ids = [session?.application.applicationId, context?.System.application.applicationId].filter((id) => id !== undefined);
    if (ids.length === 0 || ids.some((id) => id !== skill)) return falha(c, 400, "nao_autorizado");
    if (!(await verificar(c.req.raw.headers, bruto, request.timestamp))) return falha(c, 400, "nao_autorizado");
    if (request.type === "SessionEndedRequest") return c.json({ version: "1.0", response: {} });
    let fala: Fala;
    try {
      fala =
        request.type === "LaunchRequest"
          ? { texto: "Pode falar. Quer anotar, lançar um gasto ou saber o que tem hoje?", pergunta: true }
          : await responder(c.env, request.intent?.name ?? "", request.intent?.slots ?? {}, Date.now());
    } catch (erro) {
      console.error(erro instanceof Error ? erro.message : "erro na alexa");
      fala = { texto: "Não consegui gravar agora. Tente de novo daqui a pouco." };
    }
    const aberta = fala.pergunta === true;
    return c.json({
      version: "1.0",
      response: {
        outputSpeech: { type: "PlainText", text: fala.texto },
        ...(aberta ? { reprompt: { outputSpeech: { type: "PlainText", text: "Pode falar, ou diga ajuda." } } } : {}),
        shouldEndSession: !aberta,
      },
    });
  });
  return rotas;
}

export const rotasAlexa: Hono<Env> = criarAlexa(criarVerificador());
