import type { QueryClient } from "@tanstack/react-query";
import { useQuery } from "@tanstack/react-query";
import type { Habito, Tarefa } from "@anota/shared";
import { api, ErroApi, type Estado, type EstadoServidor } from "./api";

export const chaveEstado = (token: string) => ["estado", token] as const;

type Linha = { id: string; updated_at: string; deleted_at: string | null };

function mesclar<L extends Linha>(atuais: L[], novas: L[]): L[] {
  const mapa = new Map(atuais.map((linha) => [linha.id, linha]));
  for (const nova of novas) {
    const atual = mapa.get(nova.id);
    if (atual === undefined || nova.updated_at > atual.updated_at) mapa.set(nova.id, nova);
  }
  return [...mapa.values()].filter((linha) => linha.deleted_at === null);
}

function juntar(anterior: Partial<Estado> | undefined, remoto: EstadoServidor): Estado {
  return {
    cursor: remoto.cursor,
    areas: mesclar(anterior?.areas ?? [], remoto.areas),
    projects: mesclar(anterior?.projects ?? [], remoto.projects),
    tasks: mesclar(anterior?.tasks ?? [], remoto.tasks),
    habits: mesclar(anterior?.habits ?? [], remoto.habits ?? []),
    habit_checks: mesclar(anterior?.habit_checks ?? [], remoto.habit_checks ?? []),
    registros: mesclar(anterior?.registros ?? [], remoto.registros ?? []),
    registro_metas: mesclar(anterior?.registro_metas ?? [], remoto.registro_metas ?? []),
    accounts: mesclar(anterior?.accounts ?? [], remoto.accounts ?? []),
    categories: mesclar(anterior?.categories ?? [], remoto.categories ?? []),
    transactions: mesclar(anterior?.transactions ?? [], remoto.transactions ?? []),
    budgets: mesclar(anterior?.budgets ?? [], remoto.budgets ?? []),
    recurring_transactions: mesclar(anterior?.recurring_transactions ?? [], remoto.recurring_transactions ?? []),
    balance_adjustments: mesclar(anterior?.balance_adjustments ?? [], remoto.balance_adjustments ?? []),
    shopping_items: mesclar(anterior?.shopping_items ?? [], remoto.shopping_items ?? []),
    task_details: mesclar(anterior?.task_details ?? [], remoto.task_details ?? []),
    day_plans: mesclar(anterior?.day_plans ?? [], remoto.day_plans ?? []),
    career_worlds: mesclar(anterior?.career_worlds ?? [], remoto.career_worlds ?? []),
    career_phases: mesclar(anterior?.career_phases ?? [], remoto.career_phases ?? []),
    career_jobs: mesclar(anterior?.career_jobs ?? [], remoto.career_jobs ?? []),
    career_requirements: mesclar(anterior?.career_requirements ?? [], remoto.career_requirements ?? []),
    career_goals: mesclar(anterior?.career_goals ?? [], remoto.career_goals ?? []),
    career_targets: mesclar(anterior?.career_targets ?? [], remoto.career_targets ?? []),
    career_search: mesclar(anterior?.career_search ?? [], remoto.career_search ?? []),
  };
}

export function useEstado(token: string) {
  return useQuery({
    queryKey: chaveEstado(token),
    queryFn: async ({ client }) => {
      const anterior = client.getQueryData<Estado>(chaveEstado(token));
      return juntar(anterior, await api.sincronizar(token, anterior?.cursor));
    },
    refetchInterval: 30_000,
    retry: (falhas, erro) => !(erro instanceof ErroApi && (erro.status === 401 || erro.status === 400)) && falhas < 2,
  });
}

export const aplicarTarefa = (client: QueryClient, token: string, tarefa: Tarefa): void => aplicarLinha(client, token, "tasks", tarefa);

export type ChaveDeLinha = "tasks" | "habits" | "habit_checks" | "registros" | "registro_metas" | "accounts" | "categories" | "transactions" | "budgets" | "recurring_transactions" | "balance_adjustments" | "shopping_items" | "task_details" | "day_plans" | "career_worlds" | "career_phases" | "career_jobs" | "career_requirements" | "career_goals" | "career_targets" | "career_search";

export function aplicarLinha<L extends Linha>(client: QueryClient, token: string, chave: ChaveDeLinha, linha: L): void {
  client.setQueryData<Estado>(chaveEstado(token), (estado) => {
    if (estado === undefined) return estado;
    const demais = estado[chave].filter((x) => x.id !== linha.id);
    const juntos = linha.deleted_at === null ? [linha, ...demais] : demais;
    return { ...estado, [chave]: juntos };
  });
}

export const aplicarHabito = (client: QueryClient, token: string, habito: Habito): void => aplicarLinha(client, token, "habits", habito);

export function refrescar(client: QueryClient, token: string): void {
  void client.invalidateQueries({ queryKey: chaveEstado(token) });
}
