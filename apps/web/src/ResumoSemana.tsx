import { resumirSemana, type Par } from "@anota/shared";
import { useMemo } from "react";
import { litros } from "./aguaVista";
import type { Estado } from "./api";
import { Dialogo } from "./DinheiroForm";
import { diaCurto, reais } from "./dinheiroVista";

interface ResumoSemanaProps {
  estado: Estado;
  hoje: string;
  offset: number;
  aoFechar: () => void;
}

export function ResumoSemana({ estado, hoje, offset, aoFechar }: ResumoSemanaProps) {
  const r = useMemo(
    () => resumirSemana({ tarefas: estado.tasks, checks: estado.habit_checks, agua: estado.registros.filter((x) => x.kind === "agua" && x.deleted_at === null), lancamentos: estado.transactions }, hoje, offset),
    [estado, hoje, offset],
  );
  const maior = estado.categories.find((c) => c.id === r.maiorCategoria?.category_id)?.name.toLowerCase();
  const linhas: { nome: string; valor: string; par: Par; fmt: (n: number) => string; nota?: string }[] = [
    { nome: "tarefas feitas", valor: String(r.tarefas.atual), par: r.tarefas, fmt: String },
    { nome: "hábitos cumpridos", valor: String(r.habitos.atual), par: r.habitos, fmt: String },
    { nome: "água por dia", valor: `${litros(r.agua.atual)} l`, par: r.agua, fmt: (n) => `${litros(n)} l` },
    { nome: "gastos", valor: reais(r.gastos.atual), par: r.gastos, fmt: reais, ...(maior === undefined || r.maiorCategoria === null ? {} : { nota: `mais em ${maior} · ${reais(r.maiorCategoria.total)}` }) },
  ];
  return (
    <Dialogo titulo="sua semana" aoFechar={aoFechar} aoEnviar={aoFechar}>
      <p className="mono ajuste-nota">{`${diaCurto(r.de)} a ${diaCurto(r.ate)} · contra os mesmos dias da semana passada`}</p>
      <div className="semana14">
        {linhas.map((l) => {
          const d = l.par.atual - l.par.anterior;
          return (
            <div key={l.nome} data-semana={l.nome}>
              <span className="mono">{l.nome}</span>
              <b>{l.valor}</b>
              <span className="mono">{d === 0 ? "igual à passada" : `${l.fmt(Math.abs(d))} a ${d > 0 ? "mais" : "menos"}`}</span>
              {l.nota !== undefined && <span className="mono">{l.nota}</span>}
            </div>
          );
        })}
      </div>
      <div className="lancar-acoes">
        <button type="submit" className="btn principal">
          fechar
        </button>
      </div>
    </Dialogo>
  );
}
