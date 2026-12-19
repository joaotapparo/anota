import { analisarCaptura, doIso, normalizarCaptura, type Captura, type Tarefa } from "@anota/shared";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type RefObject } from "react";
import { pixels } from "./camadas";
import { anim, type Aviso } from "./comum";
import { REDUZ } from "./efeitos";
import { rotuloData, type Dia } from "./vista";

const EXEMPLOS = ['anota "comprar café amanhã 9h"', 'anota "treino segunda 18h"', 'anota "ligar para o banco"'];

export interface CapturaFeita {
  tarefa: Tarefa | null;
  destino: string;
  hora: string | null;
  confirmacao?: string;
}

interface ComandoProps {
  entrada: RefObject<HTMLInputElement | null>;
  offset: number;
  dia: Dia;
  aviso: Aviso | null;
  ocupado: boolean;
  simples?: boolean;
  exemplos?: string[];
  aoCapturar: (texto: string, captura: Captura | null) => Promise<CapturaFeita | null>;
}

export function Comando({ entrada, offset, dia, aviso, ocupado, aoCapturar, simples = false, exemplos = EXEMPLOS }: ComandoProps) {
  const [texto, setTexto] = useState("");
  const [modelo, setModelo] = useState("");
  const [confirmacao, setConfirmacao] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [faseAviso, setFaseAviso] = useState<"entrar" | "sair" | "fora">("fora");
  const textoAtual = useRef("");
  textoAtual.current = texto;
  const temporizador = useRef<number | undefined>(undefined);

  const vazio = texto.trim() === "";
  const captura = useMemo(() => (simples || vazio ? null : analisarCaptura(texto, Date.now(), offset)), [texto, offset, simples, vazio]);
  const deslocamento = texto.indexOf(normalizarCaptura(texto));
  const trecho =
    !simples && captura !== null && captura.expressao !== null && deslocamento !== -1
      ? { inicio: deslocamento + captura.expressao.inicio, fim: deslocamento + captura.expressao.fim }
      : null;
  const analise =
    confirmacao ?? (!simples && captura !== null && captura.due_at !== null ? rotuloData(doIso(captura.due_at) ?? 0, dia) : null);

  const escreverExemplos = useCallback(
    (espera: number) => {
      window.clearTimeout(temporizador.current);
      if (REDUZ) {
        setModelo(exemplos[0] ?? "");
        return;
      }
      let pos = 0;
      let apagando = false;
      let exemplo = 0;
      const passo = () => {
        if (document.activeElement === entrada.current || textoAtual.current !== "") return;
        const alvo = exemplos[exemplo] ?? "";
        pos += apagando ? -1 : 1;
        setModelo(alvo.slice(0, pos));
        let pausa = apagando ? 22 : 48 + Math.random() * 40;
        if (!apagando && pos === alvo.length) {
          pausa = 2200;
          apagando = true;
        } else if (apagando && pos === 0) {
          apagando = false;
          exemplo = (exemplo + 1) % exemplos.length;
          pausa = 500;
        }
        temporizador.current = window.setTimeout(passo, pausa);
      };
      temporizador.current = window.setTimeout(passo, espera);
    },
    [entrada, exemplos],
  );

  const fecharAviso = useCallback(() => {
    setFaseAviso("sair");
    window.setTimeout(() => setFaseAviso((fase) => (fase === "sair" ? "fora" : fase)), REDUZ ? 0 : 320);
  }, []);

  useEffect(() => {
    escreverExemplos(1500);
    return () => window.clearTimeout(temporizador.current);
  }, [escreverExemplos]);

  useEffect(() => {
    if (aviso === null) {
      setFaseAviso("fora");
      return;
    }
    setFaseAviso("entrar");
    const prazo = window.setTimeout(fecharAviso, 4200);
    return () => window.clearTimeout(prazo);
  }, [aviso, fecharAviso]);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (vazio || ocupado) return;
    const feita = await aoCapturar(texto.trim(), captura);
    if (feita === null) return;
    setTexto("");
    const hora = feita.hora !== null ? ` · ${feita.hora}` : "";
    setConfirmacao(feita.confirmacao ?? (feita.destino === "hoje" ? `✓ no seu hoje${hora}` : feita.destino === "inbox" ? "✓ capturada · inbox" : `✓ em ${feita.destino}${hora}`));
    setOk(true);
    window.setTimeout(() => setOk(false), 600);
    const prefixo = entrada.current?.closest(".comando")?.querySelector(".prefixo")?.getBoundingClientRect();
    if (prefixo !== undefined) pixels.estourar(prefixo.right, prefixo.top + 23, 8, 0.7);
  };

  return (
    <form className={`comando${ok ? " ok" : ""}`} id="comando" autoComplete="off" data-anim style={anim(4)} onSubmit={(e) => void enviar(e)}>
      <span className="prefixo">&gt;</span>
      <div className="campo">
        <div className="espelho" aria-hidden="true">
          {trecho === null ? (
            texto
          ) : (
            <>
              {texto.slice(0, trecho.inicio)}
              <mark>{texto.slice(trecho.inicio, trecho.fim)}</mark>
              {texto.slice(trecho.fim)}
            </>
          )}
        </div>
        <input
          id="entrada"
          ref={entrada}
          type="text"
          spellCheck={false}
          aria-label={simples ? "Capturar hábito" : "Capturar tarefa"}
          placeholder={modelo}
          value={texto}
          onChange={(e) => {
            setTexto(e.target.value);
            setConfirmacao(null);
          }}
          onFocus={() => {
            window.clearTimeout(temporizador.current);
            setModelo("");
            fecharAviso();
          }}
          onBlur={() => {
            if (textoAtual.current === "") escreverExemplos(1600);
          }}
          onKeyDown={(e) => {
            if (e.key !== "Escape") return;
            setTexto("");
            setConfirmacao(null);
            entrada.current?.blur();
          }}
        />
      </div>
      <span className={`analise${ok ? " ok" : ""}`} hidden={analise === null}>
        {analise}
      </span>
      <span className="dica-tecla">
        <kbd>enter</kbd> captura
      </span>
      <span className="dica-tecla">
        <kbd>n</kbd> foco
      </span>
      {faseAviso !== "fora" && aviso !== null && texto.trim() === "" && (
        <div
          className={`aviso ${faseAviso}`}
          role="status"
          onClick={() => {
            fecharAviso();
            entrada.current?.focus();
          }}
        >
          <b className="sinal">{aviso.sinal}</b>
          <span>{aviso.texto}</span>
          {aviso.desfazer !== undefined && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                aviso.desfazer?.();
                fecharAviso();
              }}
            >
              desfazer
            </button>
          )}
        </div>
      )}
    </form>
  );
}
