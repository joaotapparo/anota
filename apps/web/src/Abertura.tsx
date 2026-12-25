import { useEffect, useRef, type RefObject } from "react";
import { abertura } from "./instrumentos/abertura";
import type { Barra } from "./instrumentos/barra";
import { useAtual } from "./pecas";

export interface Chamada {
  nome: string;
  valor: string;
  nota: string;
  atencao?: boolean;
}

export interface TextosDaAbertura {
  dia: string;
  saudacao: string;
  total: number;
  chamadas: Chamada[];
}

interface AberturaProps {
  textos: TextosDaAbertura | null;
  marca: RefObject<Barra | null>;
  erro: string | undefined;
  aoTentar: () => void;
  aoSair: () => void;
  aoTerminar: () => void;
}

export function Abertura({ textos, marca, erro, aoTentar, aoSair, aoTerminar }: AberturaProps) {
  const raiz = useRef<HTMLDivElement>(null);
  const terminar = useAtual(aoTerminar);
  const pronta = textos !== null;
  const total = useAtual(textos?.total ?? 0);

  useEffect(() => {
    if (!pronta || raiz.current === null) return;
    const fim = new AbortController();
    abertura(raiz.current, fim.signal, { total: total.current, barra: () => marca.current, aoPartir: () => undefined, aoChegar: () => terminar.current() });
    return () => fim.abort();
  }, [pronta, marca, terminar, total]);

  return (
    <div className="boot abre27" ref={raiz} role="progressbar" aria-label="Abrindo o Anota">
      <i className="fundo27" />
      <canvas aria-hidden="true" />
      {textos !== null ? (
        <>
          <p className="mono dia27">{textos.dia}</p>
          <div className="num27">
            <b>0</b>
            <span className="mono">
              {textos.total === 1 ? "coisa" : "coisas"}
              <br />
              hoje
            </span>
          </div>
          <p className="oi27">{textos.saudacao}</p>
          {textos.chamadas.map((c) => (
            <div key={c.nome} className="cham27">
              <span className="mono">{c.nome}</span>
              <b>{c.valor}</b>
              <em className={c.atencao === true ? "atencao" : ""}>{c.nota}</em>
            </div>
          ))}
          <span className="mono pula27">toque para pular</span>
        </>
      ) : (
        erro !== undefined && (
          <div className="boot-erro" role="alert">
            <h2>{erro}</h2>
            <p>Seus dados continuam guardados no servidor.</p>
            <div>
              <button type="button" className="pilula" onClick={aoTentar}>
                <span className="pilula-ic">↻</span>
                <span>Tentar de novo</span>
              </button>
              <button type="button" className="link29" onClick={aoSair}>
                trocar token
              </button>
            </div>
          </div>
        )
      )}
    </div>
  );
}
