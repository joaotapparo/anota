import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { SINAIS, anim, curto, type LinhaLog } from "./comum";
import { REDUZ, useDigitar, useEmbaralhar } from "./efeitos";
import { dois, vencimento, type TarefaVista } from "./vista";

interface PainelProps {
  foco: TarefaVista | null;
  indice: number | null;
  nomeDaArea: (id: string) => string;
  nomeDoProjeto: (id: string) => string;
  ocupado: boolean;
  log: LinhaLog[];
  aoConcluir: (id: string) => void;
  aoReabrir: (id: string) => void;
  aoAdiar: (id: string) => void;
  aoDesfazer: () => void;
}

const chaveDe = (v: TarefaVista | null): string =>
  v === null ? "" : [v.tarefa.id, v.feita, v.titulo, v.atraso, v.hora, v.quando, v.tarefa.notes].join("|");

function LinhaDoLog({ linha, aoDesfazer }: { linha: LinhaLog; aoDesfazer: () => void }) {
  const texto = useRef<HTMLSpanElement>(null);
  const [desfeito, setDesfeito] = useState(false);
  useDigitar(texto, linha.texto, 9);
  return (
    <li className={`linha-log ${linha.tipo}`}>
      <b className="num-log">{dois(linha.n)}</b>
      <time>{linha.hora}</time>
      <span className="sinal-log">{SINAIS[linha.tipo]}</span>
      <span className="texto-log" ref={texto} />
      {linha.desfazer !== undefined && !desfeito && (
        <button
          type="button"
          className="desfazer"
          onClick={() => {
            linha.desfazer?.();
            setDesfeito(true);
            aoDesfazer();
          }}
        >
          desfazer
        </button>
      )}
    </li>
  );
}

export function Painel({ foco, indice, nomeDaArea, nomeDoProjeto, ocupado, log, aoConcluir, aoReabrir, aoAdiar, aoDesfazer }: PainelProps) {
  const olho = useRef<HTMLParagraphElement>(null);
  const lista = useRef<HTMLOListElement>(null);
  const [mostrado, setMostrado] = useState<{ chave: string; vista: TarefaVista | null; saindo: boolean }>({ chave: chaveDe(foco), vista: foco, saindo: false });

  useLayoutEffect(() => {
    if (chaveDe(foco) === mostrado.chave || mostrado.saindo) return;
    if (mostrado.chave === "" || REDUZ) {
      setMostrado({ chave: chaveDe(foco), vista: foco, saindo: false });
      return;
    }
    setMostrado({ ...mostrado, saindo: true });
    const temporizador = window.setTimeout(() => setMostrado({ chave: chaveDe(foco), vista: foco, saindo: false }), 160);
    return () => window.clearTimeout(temporizador);
  }, [foco, mostrado]);

  useEffect(() => {
    const el = lista.current;
    if (el !== null) el.scrollTop = el.scrollHeight;
  }, [log.length]);

  const v = mostrado.vista;
  const textoDoOlho =
    v === null
      ? ""
      : [
          v.area !== null ? nomeDaArea(v.area) : "",
          vencimento(v),
          v.tarefa.recurrence !== null ? "repete" : "",
          v.projeto !== null ? nomeDoProjeto(v.projeto) : "",
        ]
          .filter(Boolean)
          .join(" · ");
  useEmbaralhar(olho, textoDoOlho, 380, true);

  return (
    <aside className="painel">
      <section className="foco-painel" data-anim style={anim(3, { "--dx": "14px", "--dy": "0" })}>
        <p className="rotulo-painel">
          <span>foco</span>
          <span>{v === null ? "--" : curto(v.tarefa.id)}</span>
        </p>
        <div className={`foco-corpo${mostrado.saindo ? " saindo" : ""}`}>
          <div key={mostrado.chave} className="foco-conteudo">
            {v === null ? (
              <>
                <p className="foco-olho">foco</p>
                <h2 className="foco-titulo">Nada em foco.</h2>
                <p className="foco-nota">Clique numa tarefa da lista ou use ↑ ↓. Só de passar o mouse, a tarefa já aparece aqui.</p>
              </>
            ) : (
              <>
                <b className="marcao">{indice === null ? "--" : dois(indice)}</b>
                <p className="foco-olho" ref={olho} />
                <i className="foco-linha" />
                <h2 className="foco-titulo">{v.titulo}</h2>
                {v.tarefa.notes !== "" && <p className="foco-nota">{v.tarefa.notes}</p>}
                <div className="foco-acoes">
                  {v.feita ? (
                    <button type="button" className="btn" disabled={ocupado} onClick={() => aoReabrir(v.tarefa.id)}>
                      <svg>
                        <use href="#i-voltar" />
                      </svg>
                      reabrir
                    </button>
                  ) : (
                    <>
                      <button type="button" className="btn principal" disabled={ocupado} onClick={() => aoConcluir(v.tarefa.id)}>
                        <svg>
                          <use href="#i-check" />
                        </svg>
                        concluir
                      </button>
                      {!v.inbox && (
                        <button type="button" className="btn" disabled={ocupado} onClick={() => aoAdiar(v.tarefa.id)}>
                          adiar → amanhã
                        </button>
                      )}
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </section>
      <section className="console" data-anim style={anim(4, { "--dx": "14px", "--dy": "0" })}>
        <header className="console-topo">
          <span>console.log</span>
          <span className="led" title="sync" />
        </header>
        <ol className="log" ref={lista}>
          {log.map((linha) => (
            <LinhaDoLog key={linha.n} linha={linha} aoDesfazer={aoDesfazer} />
          ))}
        </ol>
      </section>
    </aside>
  );
}
