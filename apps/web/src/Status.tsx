import { Fragment, useEffect, useState } from "react";
import { anim } from "./comum";
import { dois } from "./vista";

interface ItemDeStatus {
  titulo: string;
  feita: boolean;
  hora: string | null;
}

interface StatusProps {
  sincronizadoEm: number;
  semConexao: boolean;
  itens: ItemDeStatus[];
  hoje: boolean;
  acao: string;
}

function useSegundos(): number {
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    const temporizador = window.setInterval(() => setAgora(Date.now()), 1000);
    return () => window.clearInterval(temporizador);
  }, []);
  return agora;
}

export function Status({ sincronizadoEm, semConexao, itens: pendentes, hoje, acao }: StatusProps) {
  const agora = useSegundos();
  const abertas = pendentes.filter((t) => !t.feita);
  const proximas = abertas.slice(0, 6);
  const rotulo = !hoje ? "abertas" : proximas.length > 0 ? "próximas" : "tudo feito";
  const itens = proximas.length > 0 ? proximas.map((t) => `${t.hora !== null ? `${t.hora} ` : ""}${t.titulo}`) : ["nada pendente · dia livre"];
  const total = pendentes.length;
  const feitas = total - abertas.length;
  const n = Math.min(Math.max(total, 1), 12);
  const acesas = total > 0 ? Math.round((feitas / total) * n) : 0;
  const texto = semConexao
    ? "sem conexão · tentando de novo"
    : `sync ok · há ${dois(Math.min(99, Math.max(0, Math.floor((agora - sincronizadoEm) / 1000))))}s`;

  const lote = (
    <div className="lote">
      <b>▸</b>
      <span className="rotulo-ticker">{rotulo}</span>
      {itens.map((x, i) => (
        <Fragment key={i}>
          <b>▸</b>
          <span>{x}</span>
        </Fragment>
      ))}
    </div>
  );

  return (
    <footer className="status" data-anim style={anim(6, { "--dy": "10px" })}>
      <div className="status-esq">
        <span className={`led${semConexao ? " perigo" : ""}`} />
        <span id="syncTexto">{texto}</span>
      </div>
      <div className="ticker">
        <div className="fita">
          {lote}
          {lote}
        </div>
      </div>
      <div className="status-dir">
        <span className="segmentos">
          {Array.from({ length: n }, (_, i) => (
            <i key={i} className={i < acesas ? "on" : ""} />
          ))}
        </span>
        <span className="fim">
          {feitas}/{total}
        </span>
        <span className="atalhos">
          <kbd>↑</kbd>
          <kbd>↓</kbd> navegam
        </span>
        <span className="atalhos">
          <kbd>enter</kbd> {acao}
        </span>
      </div>
    </footer>
  );
}
