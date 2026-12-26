import { doIso } from "@anota/shared";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { Leitura } from "./capturaVista";
import type { Aviso } from "./comum";
import { reais } from "./dinheiroVista";
import { rotuloData, type Dia } from "./vista";

export interface LeitorDeCaptura {
  dia: Dia;
  ler: (texto: string) => Leitura | null;
  destino: (l: Leitura) => string;
  capturar: (l: Leitura) => Promise<boolean>;
}

function quando(l: Leitura | null, dia: Dia): string {
  if (l === null) return "—";
  if (l.tipo === "gasto") return `${l.gasto.kind === "income" ? "+" : "−"}${reais(l.gasto.amount_cents)}`;
  return l.captura.due_at === null ? "—" : rotuloData(doIso(l.captura.due_at) ?? 0, dia);
}

export function CampoCaptura({ leitor }: { leitor: LeitorDeCaptura }) {
  const [texto, setTexto] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const leitura = leitor.ler(texto);
  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (leitura === null || ocupado) return;
    setOcupado(true);
    if (await leitor.capturar(leitura)) setTexto("");
    setOcupado(false);
  };
  return (
    <form autoComplete="off" data-entra onSubmit={(e) => void enviar(e)}>
      <label className="pilula campo20">
        <input
          id="bEntrada"
          placeholder="anotar tarefa ou gasto"
          aria-label="Anotar tarefa ou gasto"
          spellCheck={false}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Escape") return;
            setTexto("");
            e.currentTarget.blur();
          }}
        />
        <span className="mono" id="bLeitura">
          {leitura?.tipo === "gasto" ? "valor" : "quando"} <b>{quando(leitura, leitor.dia)}</b> · <b>{leitura === null ? "sem data" : leitor.destino(leitura)}</b>
        </span>
        <button type="submit" className="pilula-ic" aria-label="anotar">
          +
        </button>
      </label>
    </form>
  );
}

export function JanelaCaptura({ leitor, aoFechar }: { leitor: LeitorDeCaptura; aoFechar: () => void }) {
  const [texto, setTexto] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const caixa = useRef<HTMLDialogElement>(null);
  const leitura = leitor.ler(texto);
  useEffect(() => {
    const d = caixa.current;
    if (d === null) return;
    d.showModal();
    return () => d.close();
  }, []);
  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (leitura === null || ocupado) return;
    setOcupado(true);
    if (await leitor.capturar(leitura)) aoFechar();
    else setOcupado(false);
  };
  let analise: ReactNode;
  if (leitura === null)
    analise = (
      <span>
        diga quando: <b>hoje</b> · <b>amanhã 9h</b> · <b>sexta</b> · ou um gasto: <b>45,90 feira</b>
      </span>
    );
  else
    analise = (
      <>
        <span>
          {leitura.tipo === "gasto" ? "gasto" : "título"} <b>{leitura.tipo === "gasto" ? leitura.gasto.description : leitura.captura.title}</b>
        </span>
        {quando(leitura, leitor.dia) !== "—" && <span className="chip">{quando(leitura, leitor.dia)}</span>}
        <span>
          vai para <b>{leitor.destino(leitura)}</b>
        </span>
      </>
    );
  return (
    <dialog
      ref={caixa}
      className="captura console"
      aria-label="anotar"
      onCancel={(e) => {
        e.preventDefault();
        aoFechar();
      }}
      onMouseDown={(e) => e.target === e.currentTarget && aoFechar()}
    >
      <form autoComplete="off" onSubmit={(e) => void enviar(e)}>
        <div className="captura-linha">
          <span className="mono captura-rot">anota ›</span>
          <input id="capturaEntrada" autoFocus aria-label="Capturar tarefa" placeholder="comprar café amanhã 9h" spellCheck={false} value={texto} onChange={(e) => setTexto(e.target.value)} />
          <kbd>enter</kbd>
        </div>
        <div className="captura-analise faixa">{analise}</div>
      </form>
    </dialog>
  );
}

export function AvisoGeral({ aviso, aoFechar }: { aviso: Aviso | null; aoFechar: () => void }) {
  const [visivel, setVisivel] = useState(false);
  const fechar = useRef(aoFechar);
  fechar.current = aoFechar;
  useEffect(() => {
    if (aviso === null) {
      setVisivel(false);
      return;
    }
    setVisivel(true);
    const some = window.setTimeout(() => setVisivel(false), 5000);
    const fim = window.setTimeout(() => fechar.current(), 5400);
    return () => {
      window.clearTimeout(some);
      window.clearTimeout(fim);
    };
  }, [aviso]);
  if (aviso === null) return null;
  return (
    <div className={`aviso console${visivel ? " visivel" : ""}`} role="status" data-tom={aviso.tom}>
      <i className="aviso-ponto" />
      <span>{aviso.texto}</span>
      {aviso.desfazer !== undefined && (
        <button
          type="button"
          onClick={() => {
            aoFechar();
            aviso.desfazer?.();
          }}
        >
          {aviso.acao ?? "desfazer"}
        </button>
      )}
    </div>
  );
}
