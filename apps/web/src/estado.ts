import type { QueryClient } from "@tanstack/react-query";
import { useQuery } from "@tanstack/react-query";
import type { Tarefa } from "@anota/shared";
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

export function aplicarTarefa(client: QueryClient, token: string, tarefa: Tarefa): void {
  client.setQueryData<Estado>(chaveEstado(token), (estado) => {
    if (estado === undefined) return estado;
    const demais = estado.tasks.filter((t) => t.id !== tarefa.id);
    return { ...estado, tasks: tarefa.deleted_at === null ? [tarefa, ...demais] : demais };
  });
}

export function tirarTarefa(client: QueryClient, token: string, id: string): void {
  client.setQueryData<Estado>(chaveEstado(token), (estado) => (estado === undefined ? estado : { ...estado, tasks: estado.tasks.filter((t) => t.id !== id) }));
}

export function refrescar(client: QueryClient, token: string): void {
  void client.invalidateQueries({ queryKey: chaveEstado(token) });
}
