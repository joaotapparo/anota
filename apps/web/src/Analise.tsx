import { compararMeses, preverMes } from "@anota/shared";
import { useMemo } from "react";
import type { Estado } from "./api";
import { comSinal, diaCurto, mudarMes, nomeDoMes, reais, rotuloDoDia, valorAssinado } from "./dinheiroVista";

interface AnaliseProps {
  saldo: number;
  estado: Estado;
  mes: string;
  hoje: string;
  nomeDaCategoria: (id: string | null) => string;
}

export function Analise({ saldo, estado, mes, hoje, nomeDaCategoria }: AnaliseProps) {
  const previsao = useMemo(() => preverMes(saldo, estado.recurring_transactions, estado.transactions, hoje), [saldo, estado.recurring_transactions, estado.transactions, hoje]);
  const c = useMemo(() => compararMeses(mes, estado.transactions, hoje), [mes, estado.transactions, hoje]);
  const maior = Math.max(1, ...c.categorias.flatMap((x) => [x.atual, x.anterior]));
  const antes = nomeDoMes(mudarMes(mes, -1)).slice(0, 3);
  return (
    <div className="extrato-lista analise14">
      <section aria-label="Previsão">
        <p className="mono dica13">{`previsão para ${diaCurto(previsao.ate)}`}</p>
        <b className={`previsao14${previsao.saldo < 0 ? " negativo" : ""}`} data-previsao={previsao.saldo}>
          {reais(previsao.saldo)}
        </b>
        <p className="mono dica13">{previsao.itens.length === 0 ? "nenhuma recorrente por cair este mês" : `saldo de hoje ${comSinal(previsao.entradas)} ${comSinal(-previsao.saidas)}`}</p>
        {previsao.itens.map((p) => (
          <div key={`${p.recorrente.id}${p.periodo}`} className="previsto14">
            <span className="mono">{p.vencimento < hoje ? "atrasada" : rotuloDoDia(p.vencimento, hoje)}</span>
            <b>{p.recorrente.description}</b>
            <span className={`lanc-valor${p.recorrente.kind === "income" ? " mais" : ""}`}>{comSinal(valorAssinado(p.recorrente))}</span>
          </div>
        ))}
      </section>
      <section aria-label="Comparação">
        <p className="mono dica13">{`${nomeDoMes(mes)} contra ${nomeDoMes(mudarMes(mes, -1))}${c.ateODia === null ? "" : ` · até o dia ${c.ateODia}`}`}</p>
        {c.categorias.length === 0 ? (
          <p className="mono dica13">sem gastos nos dois meses</p>
        ) : (
          <p className="compara14-total">
            <b data-diferenca={c.atual - c.anterior}>{comSinal(c.atual - c.anterior)}</b>
            <span className="mono">{`${reais(c.atual)} · antes ${reais(c.anterior)}`}</span>
          </p>
        )}
        {c.categorias.map((x) => {
          const d = x.atual - x.anterior;
          return (
            <div key={x.category_id ?? "sem"} className="compara14" data-compara={nomeDaCategoria(x.category_id)}>
              <b>{nomeDaCategoria(x.category_id)}</b>
              <span className={`mono${d > 0 ? " subiu" : d < 0 ? " caiu" : ""}`}>{d === 0 ? "igual" : `${d > 0 ? "↑" : "↓"} ${reais(Math.abs(d))}`}</span>
              <span className="compara14-barras" aria-hidden="true">
                <i style={{ width: `${(x.atual / maior) * 100}%` }} />
                <i style={{ width: `${(x.anterior / maior) * 100}%` }} />
              </span>
              <span className="mono compara14-nota">{`${reais(x.atual)} · ${antes} ${reais(x.anterior)}`}</span>
            </div>
          );
        })}
      </section>
    </div>
  );
}
