import { doIso, partesLocais, type Tarefa } from "@anota/shared";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { litros } from "./aguaVista";
import type { HabitoVista } from "./habitosVista";
import { dois, saudacao, type TarefaVista } from "./vista";

const DIAS_LONGOS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const DIAS_CURTOS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const MS_DIA = 86_400_000;

export interface AguaResumo {
  total: number;
  meta: number;
  copos: number;
  ultimo: string | null;
  serie: number;
}

interface InicioProps {
  agora: number;
  offset: number;
  inicioDoDia: number;
  doDia: TarefaVista[];
  tarefas: Tarefa[];
  inbox: TarefaVista[];
  habitos: HabitoVista[];
  agua: AguaResumo;
  nomeDaArea: (id: string) => string;
  sincronizadoEm: number;
  comando: ReactNode;
  aoConcluir: (id: string) => void;
  aoAbrir: (id: string) => void;
  aoInbox: () => void;
  aoHabito: (id: string) => void;
  aoBeber: (ml: number) => void;
  aoSemana: () => void;
  sugestao: string | null;
  aoPlano: (modo: "agora" | "dia" | "fechar") => void;
}

const minutos = (hora: string): number => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5));

function falta(hora: string, agoraMin: number): string {
  const f = minutos(hora) - agoraMin;
  if (f <= 0) return "agora";
  return `em ${Math.floor(f / 60)}h${dois(f % 60)}`;
}

export function proximaTarefa(doDia: TarefaVista[], agoraMin: number): TarefaVista | null {
  const abertas = doDia.filter((t) => !t.feita);
  const comHora = abertas.filter((t) => t.hora !== null).toSorted((a, b) => (a.hora ?? "").localeCompare(b.hora ?? ""));
  return comHora.find((t) => minutos(t.hora ?? "00:00") >= agoraMin) ?? comHora[0] ?? abertas[0] ?? null;
}

function Caixa({ valor }: { valor: string }) {
  const [mostrado, setMostrado] = useState(valor);
  const anterior = useRef(valor);
  useEffect(() => {
    if (anterior.current === valor) return;
    anterior.current = valor;
    let n = 0;
    const t = window.setInterval(() => {
      n += 1;
      setMostrado(n > 6 ? valor : String(Math.floor(Math.random() * 10)));
      if (n > 6) window.clearInterval(t);
    }, 55);
    return () => window.clearInterval(t);
  }, [valor]);
  return (
    <b className="caixa-num">
      <i>{mostrado}</i>
    </b>
  );
}

const IC = {
  area: <svg viewBox="0 0 20 20"><rect x="4" y="4" width="12" height="12" rx="2" /></svg>,
  repete: <svg viewBox="0 0 20 20"><path d="M5 8a5 5 0 0 1 9-2l1 1M15 12a5 5 0 0 1-9 2l-1-1M15 4v3h-3M5 16v-3h3" /></svg>,
  relogio: <svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="6.5" /><path d="M10 6.5V10l2.5 1.5" /></svg>,
  nota: <svg viewBox="0 0 20 20"><path d="M5 4h10v12H5zM8 8h4M8 11h4" /></svg>,
  gota: <svg viewBox="0 0 20 20"><path d="M10 3c3 4 5 6.5 5 9a5 5 0 0 1-10 0c0-2.5 2-5 5-9z" /></svg>,
};

function Heroi({ p, agoraMin, nomeDaArea, aoConcluir, aoAbrir }: { p: TarefaVista | null; agoraMin: number; nomeDaArea: (id: string) => string; aoConcluir: (id: string) => void; aoAbrir: (id: string) => void }) {
  const arte = (
    <div className="h-arte" aria-hidden="true">
      <i />
      <i />
      <i />
    </div>
  );
  if (p === null) {
    return (
      <article className="card heroi" data-entra>
        {arte}
        <div className="h-base">
          <p className="mono h-local">agenda livre</p>
          <b className="h-hora">--:--</b>
          <h2 className="h-tit">Nada aberto para hoje.</h2>
        </div>
      </article>
    );
  }
  const area = p.area === null ? "inbox" : nomeDaArea(p.area);
  const id = p.tarefa.id;
  return (
    <article className="card heroi" data-entra data-proxima={id}>
      {arte}
      <div className="h-topo">
        <span className="faixa">
          <span>
            <i className="pulso" /> próxima · <b>{p.hora === null ? "sem hora" : falta(p.hora, agoraMin)}</b>
          </span>
        </span>
        <button type="button" className="quad" aria-label="Abrir a ficha" onClick={() => aoAbrir(id)}>
          ↗
        </button>
      </div>
      <div className="h-base">
        <p className="mono h-local">{`${area} · ${p.atraso ?? "hoje"}`}</p>
        <div className="h-linha">
          <b className="h-hora">{p.hora ?? "hoje"}</b>
          <button type="button" className="pilula-acao" onClick={() => aoConcluir(id)}>
            <span className="pilula-ic">✓</span>
            <span>Concluir</span>
          </button>
        </div>
        <h2 className="h-tit">{p.titulo}</h2>
        <div className="h-chips console">
          <div>
            {IC.area}
            <span className="mono">área</span>
            <b>{area}</b>
          </div>
          <div>
            {IC.repete}
            <span className="mono">repete</span>
            <b>{p.tarefa.recurrence === null ? "não" : p.tarefa.recurrence === "daily" ? "diária" : p.tarefa.recurrence.startsWith("weekly") ? "semanal" : "mensal"}</b>
          </div>
          <div>
            {IC.relogio}
            <span className="mono">falta</span>
            <b>{p.hora === null ? "—" : falta(p.hora, agoraMin).replace("em ", "")}</b>
          </div>
          <div>
            {IC.nota}
            <span className="mono">nota</span>
            <b>{p.tarefa.notes === "" ? "—" : "sim"}</b>
          </div>
        </div>
      </div>
    </article>
  );
}

function Semana({ tarefas, offset, inicioDoDia, aoSemana }: { tarefas: Tarefa[]; offset: number; inicioDoDia: number; aoSemana: () => void }) {
  const dias = Array.from({ length: 7 }, (_, k) => {
    const inicio = inicioDoDia - (6 - k) * MS_DIA;
    const n = tarefas.filter((t) => {
      const c = t.completed_at === null ? null : doIso(t.completed_at);
      return c !== null && c !== undefined && c >= inicio && c < inicio + MS_DIA;
    }).length;
    return { k, n, nome: DIAS_CURTOS[partesLocais(inicio + MS_DIA / 2, offset).diaSemana] ?? "" };
  });
  const max = Math.max(1, ...dias.map((d) => d.n));
  const total = dias.reduce((s, d) => s + d.n, 0);
  return (
    <article className="card gastos" data-entra>
      <div className="card-cab">
        <div>
          <b>Feitas</b>
          <span className="mono">últimos 7 dias</span>
          <button type="button" className={`mono semana14-abrir${partesLocais(inicioDoDia + MS_DIA / 2, offset).diaSemana === 0 ? " domingo" : ""}`} onClick={aoSemana}>
            sua semana ↗
          </button>
        </div>
        <strong>{total}</strong>
      </div>
      <div className="g-barras">
        {dias.map((d) => (
          <div key={d.k} className={`g-col${d.k === 6 ? " atual" : ""}`} style={{ "--k": d.k } as CSSProperties}>
            <span className="mono">{d.n}</span>
            <i style={{ height: `${Math.max(6, (d.n / max) * 100)}%` }} />
            <span className="mono">{d.k === 6 ? "hoje" : d.nome}</span>
          </div>
        ))}
      </div>
    </article>
  );
}

function Bilhete({ agua, aoBeber }: { agua: AguaResumo; aoBeber: (ml: number) => void }) {
  return (
    <article className="card bilhete console" data-entra>
      <div className="card-cab">
        <b>Água</b>
        <span className="mono">{`${Math.round((agua.total / Math.max(1, agua.meta)) * 100)}% da meta`}</span>
      </div>
      <div className="t-rota">
        <div>
          <b data-agua-total>{litros(agua.total)}</b>
          <span className="mono">agora</span>
        </div>
        <i className="t-traco" />
        <button type="button" className="t-gota" aria-label="Beber 250 ml" onClick={() => aoBeber(250)}>
          {IC.gota}
        </button>
        <i className="t-traco" />
        <div className="dir">
          <b>{litros(agua.meta)}</b>
          <span className="mono">meta</span>
        </div>
      </div>
      <div className="t-picote" />
      <div className="t-base">
        <div>
          <span className="mono">copos</span>
          <b>{agua.copos}</b>
        </div>
        <div>
          <span className="mono">último</span>
          <b>{agua.ultimo ?? "—"}</b>
        </div>
        <div>
          <span className="mono">série</span>
          <b>{`${agua.serie} ${agua.serie === 1 ? "dia" : "dias"}`}</b>
        </div>
      </div>
    </article>
  );
}

function Calendario({ agora, offset, tarefas, inicioDoDia }: { agora: number; offset: number; tarefas: Tarefa[]; inicioDoDia: number }) {
  const p = partesLocais(agora, offset);
  const primeiro = inicioDoDia - (p.dia - 1) * MS_DIA;
  const vazio = (partesLocais(primeiro + MS_DIA / 2, offset).diaSemana + 6) % 7;
  const dias = new Date(Date.UTC(p.ano, p.mes, 0)).getUTCDate();
  const seg = p.dia - ((p.diaSemana + 6) % 7);
  const dom = seg + 6;
  const marcas = new Map<number, number>();
  for (const t of tarefas) {
    if (t.status === "done" || t.due_at === null) continue;
    const due = doIso(t.due_at);
    if (due === null || due === undefined) continue;
    const q = partesLocais(due, offset);
    if (q.ano !== p.ano || q.mes !== p.mes || q.dia < p.dia) continue;
    marcas.set(q.dia, (marcas.get(q.dia) ?? 0) + 1);
  }
  const celulas: ReactNode[] = [];
  for (let i = 0; i < vazio; i += 1) celulas.push(<span key={`v${i}`} className="cal-d fora" />);
  for (let n = 1; n <= dias; n += 1) {
    const c = ["cal-d"];
    if (n < p.dia) c.push("passado");
    if (n >= seg && n <= dom) {
      c.push("semana");
      if (n === Math.max(1, seg)) c.push("ini");
      if (n === Math.min(dias, dom)) c.push("fim");
    }
    if (n === p.dia) c.push("hoje");
    const m = marcas.get(n) ?? 0;
    celulas.push(
      <span key={n} className={c.join(" ")} title={m > 0 ? `${m} tarefas` : undefined}>
        <span>{n}</span>
        {m > 0 && <i>{"•".repeat(Math.min(3, m))}</i>}
      </span>,
    );
  }
  return (
    <article className="card cal" data-entra>
      <div className="card-cab">
        <b>{`${(MESES[p.mes - 1] ?? "").replace(/^./, (l) => l.toUpperCase())} ${p.ano}`}</b>
        <span className="mono">{`semana ${Math.max(1, seg)}–${Math.min(dias, dom)}`}</span>
      </div>
      <div className="cal-sem mono">
        {["seg", "ter", "qua", "qui", "sex", "sáb", "dom"].map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <div className="cal-grade">{celulas}</div>
    </article>
  );
}

export function Inicio(p: InicioProps) {
  const partes = partesLocais(p.agora, p.offset);
  const agoraMin = partes.hora * 60 + partes.minuto;
  const abertas = p.doDia.filter((t) => !t.feita);
  const habitosAbertos = p.habitos.filter((h) => !h.feita).length;
  const coisas = abertas.length + habitosAbertos;
  const proxima = proximaTarefa(p.doDia, agoraMin);
  const atrasadas = abertas.filter((t) => t.classe === "atrasada");
  const plano = p.doDia.toSorted((a, b) => (a.hora ?? "99").localeCompare(b.hora ?? "99"));
  const s = saudacao(partes.hora);
  const segundos = Math.max(0, Math.round((p.agora - p.sincronizadoEm) / 1000));

  return (
    <section className="tela t-inicio" data-tela="inicio">
      <header className="b-cab">
        <div>
          <p className="mono kicker" data-entra>
            {`${DIAS_LONGOS[partes.diaSemana] ?? ""} ${dois(partes.dia)}.${dois(partes.mes)} — ${dois(partes.hora)}:${dois(partes.minuto)}:${dois(partes.segundo)} — sync ${p.sincronizadoEm === 0 ? "…" : `há ${segundos}s`}`}
          </p>
          <h1 className="b-titulo">
            <span className="cinza">{`${s.replace(/^./, (l) => l.toUpperCase())}.`}</span> {coisas === 0 ? "Nada pendente hoje." : (
              <>
                Hoje {coisas === 1 ? "é" : "são"} <Caixa valor={String(coisas)} /> {coisas === 1 ? "coisa." : "coisas."}
              </>
            )}
          </h1>
        </div>
        <div className="b-anota">{p.comando}</div>
      </header>
      <button type="button" className="agora15" onClick={() => p.aoPlano("agora")}>
        <span className="mono">e agora?</span>
        <b>{p.sugestao ?? "nada que caiba agora"}</b>
        <span aria-hidden="true">↗</span>
      </button>
      <div className="bento">
        <Heroi p={proxima} agoraMin={agoraMin} nomeDaArea={p.nomeDaArea} aoConcluir={p.aoConcluir} aoAbrir={p.aoAbrir} />
        <Semana tarefas={p.tarefas} offset={p.offset} inicioDoDia={p.inicioDoDia} aoSemana={p.aoSemana} />
        <Bilhete agua={p.agua} aoBeber={p.aoBeber} />
        <Calendario agora={p.agora} offset={p.offset} tarefas={p.tarefas} inicioDoDia={p.inicioDoDia} />
        <div className="pilha" data-entra>
          <button type="button" className="card inbox" onClick={p.aoInbox}>
            <div className="card-cab">
              <b>Inbox</b>
              <span className="mono">triar ↗</span>
            </div>
            <b className="pilha-num">{dois(p.inbox.length)}</b>
            <div className="notas">
              {p.inbox.slice(0, 3).map((t, i) => (
                <span key={t.tarefa.id} style={{ "--i": i } as CSSProperties}>
                  {t.titulo}
                </span>
              ))}
            </div>
          </button>
          <article className="card atraso console">
            <div className="card-cab">
              <b>Atrasadas</b>
              <span className="mono laranja">{dois(atrasadas.length)}</span>
            </div>
            <div className="atrasos">
              {atrasadas.length === 0 ? (
                <p className="mono vazio">nada atrasado</p>
              ) : (
                atrasadas.map((t) => (
                  <button key={t.tarefa.id} type="button" className="at" onClick={() => p.aoAbrir(t.tarefa.id)}>
                    <span>{t.titulo}</span>
                    <span className="mono">{t.atraso}</span>
                  </button>
                ))
              )}
            </div>
          </article>
        </div>
        <article className="card habitos-c" data-entra>
          <div className="card-cab">
            <b>Hábitos</b>
            <span className="mono">{`${p.habitos.length - habitosAbertos}/${p.habitos.length}`}</span>
          </div>
          <div className="hb-lista">
            {p.habitos.length === 0 ? (
              <p className="mono vazio">nenhum hábito para hoje</p>
            ) : (
              p.habitos.map((h) => (
                <div key={h.habito.id} className={`hb${h.feita ? " feito" : ""}`}>
                  <span>{h.habito.title}</span>
                  <span className="mono">{`${h.serie} ${h.serie === 1 ? "dia" : "dias"}`}</span>
                  <button type="button" aria-label={h.feita ? `Desmarcar ${h.habito.title}` : `Marcar ${h.habito.title}`} onClick={() => p.aoHabito(h.habito.id)}>
                    ✓
                  </button>
                </div>
              ))
            )}
          </div>
        </article>
        <article className="card plano" data-entra>
          <div className="card-cab">
            <b>Plano do dia</b>
            <button type="button" className="mono semana14-abrir" onClick={() => p.aoPlano("dia")}>
              seu dia ↗
            </button>
            <span className="mono">{`${plano.filter((t) => t.feita).length} de ${plano.length} feitas`}</span>
          </div>
          <div className="plano-lista">
            {plano.length === 0 ? (
              <p className="mono vazio">nada marcado para hoje</p>
            ) : (
              plano.map((t) => (
                <div key={t.tarefa.id} className={`p-linha${t.feita ? " feita" : ""}`} data-plano={t.tarefa.id}>
                  <span className="p-ic">{t.hora ?? "··:··"}</span>
                  <button type="button" className="p-tt" onClick={() => p.aoAbrir(t.tarefa.id)}>
                    <b>{t.titulo}</b>
                    <span className="mono">{`${t.area === null ? "inbox" : p.nomeDaArea(t.area)}${t.atraso === null ? "" : ` · ${t.atraso}`}`}</span>
                  </button>
                  <button type="button" className="p-bt" aria-label={t.feita ? `Reabrir ${t.titulo}` : `Concluir ${t.titulo}`} onClick={() => p.aoConcluir(t.tarefa.id)}>
                    {t.feita ? "feito" : "fazer"}
                  </button>
                </div>
              ))
            )}
          </div>
        </article>
      </div>
    </section>
  );
}
