import { useLayoutEffect, useRef, useState, type TransitionEvent } from "react";
import { REDUZ, useDigitar, useEmbaralhar } from "./efeitos";
import { anim } from "./comum";
import { dois, hhmm, type TarefaVista, type Vista } from "./vista";

const PILHA = "01234567890".split("");

function Digito({ n }: { n: number }) {
  const [posicao, setPosicao] = useState(0);
  const [semTransicao, setSemTransicao] = useState(false);
  const atual = useRef(0);

  useLayoutEffect(() => {
    if (n === atual.current) return;
    const volta = n < atual.current && !REDUZ;
    atual.current = n;
    setPosicao(volta ? 10 + n : n);
  }, [n]);

  useLayoutEffect(() => {
    if (!semTransicao) return;
    const quadro = requestAnimationFrame(() => requestAnimationFrame(() => setSemTransicao(false)));
    return () => cancelAnimationFrame(quadro);
  }, [semTransicao]);

  const aoFim = (e: TransitionEvent<HTMLElement>) => {
    if (e.propertyName !== "transform" || atual.current === posicao) return;
    setSemTransicao(true);
    setPosicao(atual.current);
  };

  return (
    <span className="digito">
      <span className="pilha" style={{ transform: `translateY(-${posicao}em)`, transition: semTransicao ? "none" : undefined }} onTransitionEnd={aoFim}>
        {PILHA.map((d, i) => (
          <span key={i}>{d}</span>
        ))}
      </span>
    </span>
  );
}

export function Relogio({ agora }: { agora: number }) {
  const d = new Date(agora);
  const digitos = [
    Math.floor(d.getHours() / 10),
    d.getHours() % 10,
    Math.floor(d.getMinutes() / 10),
    d.getMinutes() % 10,
    Math.floor(d.getSeconds() / 10),
    d.getSeconds() % 10,
  ];
  return (
    <div className="relogiao" data-hora={`${dois(d.getHours())}:${dois(d.getMinutes())}:${dois(d.getSeconds())}`} data-anim style={anim(3, { "--dx": "14px", "--dy": "0" })}>
      <span className="par">
        <Digito n={digitos[0] ?? 0} />
        <Digito n={digitos[1] ?? 0} />
      </span>
      <span className="dois">:</span>
      <span className="par">
        <Digito n={digitos[2] ?? 0} />
        <Digito n={digitos[3] ?? 0} />
      </span>
      <span className="dois pequeno">:</span>
      <span className="par p">
        <Digito n={digitos[4] ?? 0} />
        <Digito n={digitos[5] ?? 0} />
      </span>
    </div>
  );
}

interface CabecaProps {
  titulo: string;
  sobrelinha: string;
  agora: number;
  offset: number;
  vista: Vista;
  visiveis: TarefaVista[];
  sel: string | null;
  aoSelecionar: (id: string) => void;
  aoEco: (id: string | null) => void;
}

export function Cabeca({ titulo, sobrelinha, agora, offset, vista, visiveis, sel, aoSelecionar, aoEco }: CabecaProps) {
  const tituloEl = useRef<HTMLSpanElement>(null);
  const linhaEl = useRef<HTMLParagraphElement>(null);
  useEmbaralhar(tituloEl, titulo, 420);
  useDigitar(linhaEl, sobrelinha, 8);

  const d = new Date(agora);
  const minutos = d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
  const pct = Math.max(0, Math.min(100, ((minutos - 360) / 1080) * 100));
  const pontos = visiveis.filter((t) => t.hora !== null && t.atraso === null);

  return (
    <>
      <p className="sobrelinha" data-anim style={anim(2)} ref={linhaEl} />
      <div className="cabeca">
        <h1 className="titulo" data-anim="cortina" style={anim(2)}>
          <span ref={tituloEl} />
          <span className="cursor-bloco" />
        </h1>
        <Relogio agora={agora} />
      </div>
      <div className="trilho" data-anim style={anim(3)} hidden={vista !== "hoje"}>
        <div className="trilho-base" />
        <div className="trilho-passado" style={{ width: `${pct}%` }} />
        <div className="marcas">
          {[6, 9, 12, 15, 18, 21, 24].map((h) => (
            <i key={h} className="marca" style={{ left: `${((h * 60 - 360) / 1080) * 100}%` }}>
              <span>{dois(h % 24)}</span>
            </i>
          ))}
        </div>
        <div className="pontos" onMouseLeave={() => aoEco(null)}>
          {pontos.map((t, i) => {
            const [hh, mm] = (t.hora ?? "00:00").split(":").map(Number);
            const esquerda = (((hh ?? 0) * 60 + (mm ?? 0) - 360) / 1080) * 100;
            return (
              <i
                key={t.tarefa.id}
                className={`ponto${t.feita ? " feita" : ""}${sel === t.tarefa.id ? " on" : ""}`}
                style={{ left: `${esquerda.toFixed(3)}%`, animationDelay: REDUZ ? "0ms" : `${i * 70}ms` }}
                title={`${t.hora ?? ""} · ${t.titulo}`}
                onClick={() => aoSelecionar(t.tarefa.id)}
                onMouseEnter={() => aoEco(t.tarefa.id)}
              />
            );
          })}
        </div>
        <div className="agulha" style={{ left: `${pct}%` }}>
          <span>{hhmm(agora, offset)}</span>
        </div>
      </div>
    </>
  );
}
