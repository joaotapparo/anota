export interface Aviso {
  sinal: string;
  texto: string;
  desfazer?: () => void;
  acao?: string;
  tom?: "agua";
}

export type Estagio = "fazendo" | "glitch" | "feita";

