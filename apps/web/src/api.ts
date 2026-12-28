import type { Ajuste, Alvo, Area, Busca, Categoria, Conta, Detalhe, DetalhePut, Fase, FasePatch, Habito, HabitoCheck, HabitoCriacao, HabitoPatch, ItemCompra, Lancamento, MetaFixa, Mundo, Orcamento, PlanoDoDia, Projeto, Recorrente, Registro, RegistroCriacao, RegistroMeta, Requisito, Tarefa, TarefaCriacao, TarefaPatch, TriagemPatch, Vaga, VagaPatch } from "@anota/shared";

export interface EstadoServidor {
  cursor: string;
  areas: Area[];
  projects: Projeto[];
  tasks: Tarefa[];
  habits: Habito[];
  habit_checks: HabitoCheck[];
  registros?: Registro[];
  registro_metas?: RegistroMeta[];
  accounts?: Conta[];
  categories?: Categoria[];
  transactions?: Lancamento[];
  budgets?: Orcamento[];
  recurring_transactions?: Recorrente[];
  balance_adjustments?: Ajuste[];
  shopping_items?: ItemCompra[];
  task_details?: Detalhe[];
  day_plans?: PlanoDoDia[];
  career_worlds?: Mundo[];
  career_phases?: Fase[];
  career_jobs?: Vaga[];
  career_requirements?: Requisito[];
  career_goals?: Alvo[];
  career_targets?: MetaFixa[];
  career_search?: Busca[];
}

type Carimbos = "created_at" | "updated_at" | "deleted_at";
export type ContaNova = Pick<Conta, "id" | "name" | "sort">;
export type CategoriaNova = Pick<Categoria, "id" | "name" | "sort">;
export type LancamentoNovo = Omit<Lancamento, Carimbos | "source" | "recurring_id" | "recurring_period">;
export type LancamentoPatch = Partial<Omit<LancamentoNovo, "id">>;
export type RecorrenteNova = Omit<Recorrente, Carimbos>;
export type RecorrentePatch = Partial<Omit<RecorrenteNova, "id">>;

export interface Estado {
  cursor: string;
  areas: Area[];
  projects: Projeto[];
  tasks: Tarefa[];
  habits: Habito[];
  habit_checks: HabitoCheck[];
  registros: Registro[];
  registro_metas: RegistroMeta[];
  accounts: Conta[];
  categories: Categoria[];
  transactions: Lancamento[];
  budgets: Orcamento[];
  recurring_transactions: Recorrente[];
  balance_adjustments: Ajuste[];
  shopping_items: ItemCompra[];
  task_details: Detalhe[];
  day_plans: PlanoDoDia[];
  career_worlds: Mundo[];
  career_phases: Fase[];
  career_jobs: Vaga[];
  career_requirements: Requisito[];
  career_goals: Alvo[];
  career_targets: MetaFixa[];
  career_search: Busca[];
}

export class ErroApi extends Error {
  constructor(
    readonly status: number,
    readonly codigo: string,
    readonly detalhes?: unknown,
  ) {
    super(codigo);
    this.name = "ErroApi";
  }
}

type Pedido = Omit<RequestInit, "headers"> & { headers?: Record<string, string> };

async function chamada<T>(token: string, caminho: string, pedido: Pedido = {}): Promise<T> {
  const resposta = await fetch(caminho, {
    ...pedido,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(pedido.body === undefined ? {} : { "content-type": "application/json" }),
      ...pedido.headers,
    },
  });
  if (!resposta.ok) {
    const corpo = (await resposta.json().catch(() => null)) as { erro?: string; detalhes?: unknown } | null;
    throw new ErroApi(resposta.status, corpo?.erro ?? "erro_interno", corpo?.detalhes);
  }
  return (resposta.status === 204 ? undefined : await resposta.json()) as T;
}

export const tzLocal = (): number => -new Date().getTimezoneOffset();

export const api = {
  meta: (token: string) => chamada<{ schema: number; agora: string }>(token, "/v1/meta"),
  sincronizar: (token: string, since?: string) =>
    chamada<EstadoServidor>(token, `/v1/sync${since === undefined ? "" : `?since=${encodeURIComponent(since)}`}`),
  criar: (token: string, corpo: TarefaCriacao) => chamada<Tarefa>(token, "/v1/tasks", { method: "POST", body: JSON.stringify(corpo) }),
  editar: (token: string, id: string, corpo: TarefaPatch) =>
    chamada<Tarefa>(token, `/v1/tasks/${id}`, { method: "PATCH", body: JSON.stringify(corpo) }),
  concluir: (token: string, id: string, tz: number) => chamada<Tarefa>(token, `/v1/tasks/${id}/complete?tz=${tz}`, { method: "POST" }),
  reabrir: (token: string, id: string) => chamada<Tarefa>(token, `/v1/tasks/${id}/reopen`, { method: "POST" }),
  excluir: (token: string, id: string) => chamada<void>(token, `/v1/tasks/${id}`, { method: "DELETE" }),
  criarHabito: (token: string, corpo: HabitoCriacao) => chamada<Habito>(token, "/v1/habits", { method: "POST", body: JSON.stringify(corpo) }),
  editarHabito: (token: string, id: string, corpo: HabitoPatch) => chamada<Habito>(token, `/v1/habits/${id}`, { method: "PATCH", body: JSON.stringify(corpo) }),
  excluirHabito: (token: string, id: string) => chamada<void>(token, `/v1/habits/${id}`, { method: "DELETE" }),
  marcarHabito: (token: string, id: string, dia: string) => chamada<HabitoCheck>(token, `/v1/habits/${id}/check`, { method: "POST", body: JSON.stringify({ day: dia }) }),
  desmarcarHabito: (token: string, id: string, dia: string) => chamada<void>(token, `/v1/habits/${id}/check/${dia}`, { method: "DELETE" }),
  criarRegistro: (token: string, corpo: RegistroCriacao) => chamada<Registro>(token, "/v1/registros", { method: "POST", body: JSON.stringify(corpo) }),
  excluirRegistro: (token: string, id: string) => chamada<void>(token, `/v1/registros/${id}`, { method: "DELETE" }),
  definirMeta: (token: string, kind: "agua", goal: number) => chamada<RegistroMeta>(token, `/v1/registro-metas/${kind}`, { method: "PUT", body: JSON.stringify({ goal }) }),
  gerarRecorrentes: (token: string, tz: number) => chamada<{ gerados: number; tarefas_criadas: number }>(token, `/v1/financas/resumo?tz=${tz}`),
  criarConta: (token: string, corpo: ContaNova) => chamada<Conta>(token, "/v1/financas/contas", { method: "POST", body: JSON.stringify(corpo) }),
  criarCategoria: (token: string, corpo: CategoriaNova) => chamada<Categoria>(token, "/v1/financas/categorias", { method: "POST", body: JSON.stringify(corpo) }),
  criarLancamento: (token: string, corpo: LancamentoNovo) => chamada<Lancamento>(token, "/v1/financas/lancamentos", { method: "POST", body: JSON.stringify(corpo) }),
  editarLancamento: (token: string, id: string, corpo: LancamentoPatch) => chamada<Lancamento>(token, `/v1/financas/lancamentos/${id}`, { method: "PATCH", body: JSON.stringify(corpo) }),
  excluirLancamento: (token: string, id: string) => chamada<void>(token, `/v1/financas/lancamentos/${id}`, { method: "DELETE" }),
  criarRecorrente: (token: string, corpo: RecorrenteNova) => chamada<Recorrente>(token, "/v1/financas/recorrentes", { method: "POST", body: JSON.stringify(corpo) }),
  editarRecorrente: (token: string, id: string, corpo: RecorrentePatch) => chamada<Recorrente>(token, `/v1/financas/recorrentes/${id}`, { method: "PATCH", body: JSON.stringify(corpo) }),
  excluirRecorrente: (token: string, id: string) => chamada<void>(token, `/v1/financas/recorrentes/${id}`, { method: "DELETE" }),
  definirLimite: (token: string, categoria: string, monthly_limit_cents: number) => chamada<Orcamento>(token, `/v1/financas/metas/${categoria}`, { method: "PUT", body: JSON.stringify({ monthly_limit_cents }) }),
  excluirLimite: (token: string, categoria: string) => chamada<void>(token, `/v1/financas/metas/${categoria}`, { method: "DELETE" }),
  conciliar: (token: string, corpo: { id: string; account_id: string; day: string; real_balance_cents: number }) => chamada<Ajuste>(token, "/v1/financas/conciliar", { method: "POST", body: JSON.stringify(corpo) }),
  criarCompra: (token: string, corpo: Pick<ItemCompra, "id" | "title" | "quantity">) => chamada<ItemCompra>(token, "/v1/compras", { method: "POST", body: JSON.stringify(corpo) }),
  editarCompra: (token: string, id: string, corpo: { checked?: boolean; closed?: boolean }) => chamada<ItemCompra>(token, `/v1/compras/${id}`, { method: "PATCH", body: JSON.stringify(corpo) }),
  excluirCompra: (token: string, id: string) => chamada<void>(token, `/v1/compras/${id}`, { method: "DELETE" }),
  fecharCompra: (token: string, transaction: LancamentoNovo | null) => chamada<{ fechados: number; transaction: Lancamento | null }>(token, "/v1/compras/fechar", { method: "POST", body: JSON.stringify({ transaction }) }),
  gravarDetalhe: (token: string, id: string, corpo: DetalhePut) => chamada<Detalhe>(token, `/v1/plano/detalhes/${id}`, { method: "PUT", body: JSON.stringify(corpo) }),
  gravarDia: (token: string, dia: string, corpo: Pick<PlanoDoDia, "task_ids" | "accepted_at" | "closed_at">) => chamada<PlanoDoDia>(token, `/v1/plano/dias/${dia}`, { method: "PUT", body: JSON.stringify(corpo) }),
  editarFase: (token: string, id: string, corpo: FasePatch) => chamada<Fase>(token, `/v1/carreira/fases/${id}`, { method: "PATCH", body: JSON.stringify(corpo) }),
  editarVaga: (token: string, id: string, corpo: VagaPatch) => chamada<Vaga>(token, `/v1/carreira/vagas/${id}`, { method: "PATCH", body: JSON.stringify(corpo) }),
  triarVaga: (token: string, id: string, corpo: TriagemPatch) => chamada<Vaga>(token, `/v1/carreira/vagas/${id}`, { method: "PATCH", body: JSON.stringify(corpo) }),
  buscarVagas: (token: string) => chamada<Busca>(token, "/v1/carreira/buscar", { method: "POST" }),
  editarRequisito: (token: string, id: string, level: number) => chamada<Requisito>(token, `/v1/carreira/requisitos/${id}`, { method: "PATCH", body: JSON.stringify({ level }) }),
  excluirAjuste: (token: string, id: string) => chamada<void>(token, `/v1/financas/ajustes/${id}`, { method: "DELETE" }),
};
