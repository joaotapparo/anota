import { useCallback, useEffect, useRef, useState } from "react";
import { Chips, Dialogo } from "./DinheiroForm";
import { pomodoro } from "./instrumentos/pomodoro";
import { tomate } from "./instrumentos/tomate";
import { useAtual, usePeca } from "./pecas";
import { minutosESegundos } from "./planoVista";
import { areiaDe, avancar, comecar, focosDoCiclo, inteiro, lerPomodoro, novoPomodoro, parar, pausar, pausaDe, proximoFoco, restaDe, RODADAS, type Pomodoro as Estado, type Ritmo } from "./pomodoroVista";

const CHAVE = "anota.pomodoro";

export const relogio = (p: Estado, agora: number): string => minutosESegundos(Math.ceil(restaDe(p, agora) / 1000));

function tocar(): void {
  try {
    const som = new AudioContext();
    [660, 880].forEach((hz, i) => {
      const o = som.createOscillator();
      const g = som.createGain();
      const t = som.currentTime + i * 0.22;
      o.frequency.value = hz;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.16, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      o.connect(g).connect(som.destination);
      o.start(t);
      o.stop(t + 0.55);
    });
    window.setTimeout(() => void som.close(), 1200);
  } catch {
    return;
  }
}

export function usePomodoro(agora: number, hoje: string, aoVirar: (p: Estado, texto: string) => void): { p: Estado; mudar: (p: Estado) => void } {
  const [p, setP] = useState(() => lerPomodoro(localStorage.getItem(CHAVE), hoje));
  const [toque, setToque] = useState(0);
  const virou = useAtual(aoVirar);
  const mudar = useCallback((novo: Estado) => {
    localStorage.setItem(CHAVE, JSON.stringify(novo));
    setP(novo);
  }, []);

  const obreiro = useRef<Worker | null>(null);
  useEffect(() => {
    const w = new Worker(new URL("./despertador.ts", import.meta.url), { type: "module" });
    w.onmessage = () => setToque((n) => n + 1);
    obreiro.current = w;
    return () => w.terminate();
  }, []);
  useEffect(() => obreiro.current?.postMessage(p.fim === null ? null : p.fim - Date.now()), [p.fim]);

  useEffect(() => {
    const aoGuardar = (e: StorageEvent) => {
      if (e.key === CHAVE) setP(lerPomodoro(e.newValue, hoje));
    };
    window.addEventListener("storage", aoGuardar);
    return () => window.removeEventListener("storage", aoGuardar);
  }, [hoje]);

  useEffect(() => {
    const novo = avancar(p, Math.max(agora, Date.now()), hoje);
    if (novo === p) return;
    mudar(novo);
    if (p.fim === null) return;
    const texto = novo.fase === "pausa" ? `foco feito · pausa de ${pausaDe(novo.ritmo, novo.rodada)} min` : "a pausa acabou · quando quiser, comece";
    tocar();
    if (document.hidden && "Notification" in window && Notification.permission === "granted") new Notification("Pomodoro", { body: texto });
    virou.current(novo, texto);
  }, [p, agora, toque, hoje, mudar, virou]);

  const titulo = p.fim === null ? null : `${relogio(p, agora)} · ${p.fase}`;
  useEffect(() => {
    if (titulo === null) return;
    const antes = document.title;
    document.title = titulo;
    return () => {
      document.title = antes;
    };
  }, [titulo]);

  return { p, mudar };
}

export function TomateDoCiclo({ focos }: { focos: number }) {
  const atual = useAtual(focos);
  const { caixa } = usePeca<void, HTMLSpanElement>((el, sinal) => tomate(el, sinal, () => atual.current));
  return (
    <span className="pomo32-mini" ref={caixa} aria-hidden="true">
      <canvas />
    </span>
  );
}

interface Props {
  p: Estado;
  agora: number;
  tarefas: { id: string; titulo: string }[];
  sugerida: string | null;
  aoMudar: (p: Estado) => void;
  aoFechar: () => void;
}

export function JanelaPomodoro({ p, agora, tarefas, sugerida, aoMudar, aoFechar }: Props) {
  const atual = useAtual(p);
  const { caixa } = usePeca((el, sinal) => pomodoro(el, sinal, () => ({ areia: areiaDe(atual.current, Date.now()), correndo: atual.current.fim !== null, focos: focosDoCiclo(atual.current) })));
  const focos = focosDoCiclo(p);
  const novo = inteiro(p);
  const correndo = p.fim !== null;
  const escolhida = p.tarefa ?? (novo ? sugerida : null);
  const tarefa = tarefas.some((t) => t.id === escolhida) ? escolhida : null;
  const principal = p.fase === "pausa" ? "voltar ao foco" : correndo ? "pausar" : novo ? "começar" : "continuar";
  const agir = () => {
    const t = Date.now();
    if (correndo && p.fase === "foco") {
      aoMudar(pausar(p, t));
      return;
    }
    if ("Notification" in window && Notification.permission === "default") void Notification.requestPermission();
    aoMudar(comecar({ ...(p.fase === "pausa" ? proximoFoco(p) : p), tarefa }, t));
  };
  return (
    <Dialogo titulo="pomodoro" aoFechar={aoFechar} aoEnviar={agir}>
      <div className="pomo32">
        <div className="pomo32-peca" ref={caixa}>
          <canvas role="img" aria-label={areiaDe(p, agora) === null ? `tomate com ${focos} de ${RODADAS} partes cheias` : "ampulheta com a areia que falta do foco"} />
        </div>
        <div className="pomo32-lado">
          <p className="mono" data-fase={p.fase}>{`${p.fase} · ${p.rodada} de ${RODADAS}`}</p>
          <b className={correndo && p.fase === "foco" ? "pomo32-tempo agora" : "pomo32-tempo"} data-pomodoro>
            {relogio(p, agora)}
          </b>
          <em>{p.fase === "pausa" ? "levante, beba água" : correndo ? "só isto, até acabar" : novo ? "uma coisa por vez" : "parado no meio"}</em>
          <label className="mono">
            em
            <select value={tarefa ?? ""} aria-label="Tarefa do foco" onChange={(e) => aoMudar({ ...p, tarefa: e.target.value === "" ? null : e.target.value })}>
              <option value="">nenhuma tarefa</option>
              {tarefas.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.titulo}
                </option>
              ))}
            </select>
          </label>
          {novo && (
            <Chips<Ritmo>
              rotulo="Ritmo"
              opcoes={[[25, "25 + 5"], [50, "50 + 10"]]}
              valor={p.ritmo}
              aoEscolher={(r) => aoMudar({ ...novoPomodoro(p.dia, r), rodada: p.rodada, feitos: p.feitos, tarefa: p.tarefa })}
            />
          )}
        </div>
      </div>
      <div className="lancar-acoes pomo32-pe">
        <span className="mono">{`${p.feitos} ${p.feitos === 1 ? "feito" : "feitos"} hoje`}</span>
        {!novo && (
          <button type="button" className="btn claro" onClick={() => aoMudar(parar(p))}>
            parar
          </button>
        )}
        <button type="submit" className="btn" data-foco>
          {principal}
        </button>
      </div>
    </Dialogo>
  );
}
