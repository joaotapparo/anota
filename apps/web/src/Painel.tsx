import { useLayoutEffect, useRef, useState } from "react";
import { anim, curto } from "./comum";
import { REDUZ, useEmbaralhar } from "./efeitos";
import { dois, vencimento, type TarefaVista } from "./vista";

interface PainelProps {
  foco: TarefaVista | null;
  indice: number | null;
  nomeDaArea: (id: string) => string;
  nomeDoProjeto: (id: string) => string;
  ocupado: boolean;
  aoConcluir: (id: string) => void;
  aoReabrir: (id: string) => void;
  aoAdiar: (id: string) => void;
}

const chaveDe = (v: TarefaVista | null): string =>
  v === null ? "" : [v.tarefa.id, v.feita, v.titulo, v.atraso, v.hora, v.quando, v.tarefa.notes].join("|");

export function Painel({ foco, indice, nomeDaArea, nomeDoProjeto, ocupado, aoConcluir, aoReabrir, aoAdiar }: PainelProps) {
  const olho = useRef<HTMLParagraphElement>(null);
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
    </aside>
  );
}
