export interface PlanoDeCarreira {
  mundos: {
    chave: string;
    nome: string;
    titulo: string;
    inicio: string;
    fim: string;
    pronto: string;
    fases: {
      chave: string;
      nome: string;
      prazo: string;
      feita?: string;
      troca?: "interviews" | "accepted";
      maximo?: number;
      tarefas: { chave: string; nome: string; alvo?: number; vaga?: string; conta?: "interviews" | "weeks" | "sent" }[];
    }[];
  }[];
  vagas: Record<string, { nome?: string; cargo?: string; nota?: number; prazo?: string; modo?: string; obs?: string; requisitos?: string[] }>;
  requisitos: { chave: string; nome: string; vagas: number; nivel: 0 | 1 | 2; termos?: string[]; prova?: string }[];
  metas?: { chave: string; empresa: string; cargo?: string; nomes?: string[]; requisitos?: string[] }[];
  busca?: { cidades: string[] };
  alvos: { chave: string; tipo: "weekly" | "interviews" | "certificate"; nome: string; valor: number }[];
}
export function idDe(tabela: "mundo" | "fase" | "vaga" | "requisito" | "alvo" | "meta" | "busca", chave: string): string;
export function lerCsv(texto: string): Record<string, string>[];
export function montarSql(plano: PlanoDeCarreira, candidaturas: Record<string, string>[], pesquisadas?: Record<string, string>[]): string[];
export function digitalDe(empresa: string, cargo: string): string;
export function chaveDaUrl(url: string): string | null;
