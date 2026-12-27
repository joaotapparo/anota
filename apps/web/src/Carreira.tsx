import type { QueryClient } from "@tanstack/react-query";
import { compensar, concluirFase, ESTAGIOS, moverVaga, percurso, revisar, tocarTarefa, type EstagioDaVaga, type Fase, type FasePatch, type FaseVista, type Percurso, type Requisito, type Vaga, type VagaPatch } from "@anota/shared";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api, type Estado } from "./api";
import { faiscas, pixels } from "./camadas";
import { certificados, doMaisPedido, metaDeEntrevistas, metaSemanal, NOMES_DO_ESTAGIO, ondeEntro, pastasDaGaveta, prazoPerto, quadroDeVagas, quantoTenho, REVISOES, situacao, TROCAS, type QuadroDeVagas } from "./carreiraVista";
import { diaCurto } from "./dinheiroVista";
import { aplicarLinha, chaveEstado, refrescar, type ChaveDeLinha } from "./estado";
import { fechadura } from "./instrumentos/fechadura";
import { gaveta } from "./instrumentos/gaveta";
import { mapa } from "./instrumentos/mapa";
import { Azulejo, Conta, Linhas, Peca, Rola, Segs, Tela, useAtual, usePeca, usePor } from "./pecas";

export type SecaoDaCarreira = "plano" | "vagas" | "falta";
export const SECOES_DA_CARREIRA: [SecaoDaCarreira, string][] = [["plano", "plano"], ["vagas", "vagas"], ["falta", "o que falta"]];

const LIMITE = 30;
const NIVEIS = ["falta", "em parte", "já tenho"] as const;

interface CarreiraProps {
  pronta: boolean;
  secao: SecaoDaCarreira;
  aoSecao: (s: SecaoDaCarreira) => void;
  token: string;
  client: QueryClient;
  estado: Estado;
  hoje: string;
  executar: (operacao: () => Promise<void>, refazer?: boolean) => Promise<boolean>;
  avisar: (sinal: string, texto: string, desfazer?: () => void) => void;
  alvo: string | null;
  aoAbrirAlvo: () => void;
}

type Editavel = Fase | Vaga | Requisito;

export function Carreira({ pronta, secao, aoSecao, token, client, estado, hoje, executar, avisar, alvo, aoAbrirAlvo }: CarreiraProps) {
  const [fase, setFase] = useState<string | null>(null);
  const [vaga, setVaga] = useState<string | null>(null);
  const [requisito, setRequisito] = useState<string | null>(null);
  const fila = useRef<Promise<unknown>>(Promise.resolve());
  const aCaminho = useRef(new Map<string, number>());

  const meta = metaSemanal(estado.career_goals);
  const plano = useMemo(() => percurso(estado.career_worlds, estado.career_phases, estado.career_jobs, hoje, meta), [estado.career_worlds, estado.career_phases, estado.career_jobs, hoje, meta]);
  const quadro = useMemo(() => quadroDeVagas(estado.career_jobs, hoje, meta), [estado.career_jobs, hoje, meta]);

  const abrirAlvo = useAtual(aoAbrirAlvo);
  useEffect(() => {
    if (alvo === null) return;
    setVaga(alvo);
    abrirAlvo.current();
  }, [alvo, abrirAlvo]);

  const editar = <L extends Editavel>(chave: ChaveDeLinha, id: string, patch: Partial<L>, enviar: (patch: Partial<L>) => Promise<L>, sinal: string, texto: string): void => {
    const ler = () => (client.getQueryData<Estado>(chaveEstado(token))?.[chave] as unknown as L[] | undefined)?.find((l) => l.id === id);
    const antes = ler();
    if (antes === undefined) return;
    const volta = Object.fromEntries(Object.keys(patch).map((k) => [k, antes[k as keyof L]])) as Partial<L>;
    const mudar = (campos: Partial<L>) => {
      const agora = ler();
      if (agora !== undefined) aplicarLinha(client, token, chave, { ...agora, ...campos });
    };
    const trocar = (campos: Partial<L>, inverso: Partial<L>): Promise<boolean> => {
      mudar(campos);
      aCaminho.current.set(id, (aCaminho.current.get(id) ?? 0) + 1);
      let primeira = true;
      const operacao = async () => {
        if (!primeira) mudar(campos);
        try {
          const nova = await enviar(campos);
          if ((aCaminho.current.get(id) ?? 0) <= 1) aplicarLinha(client, token, chave, nova);
          refrescar(client, token);
        } catch (erro) {
          mudar(inverso);
          throw erro;
        } finally {
          if (primeira) aCaminho.current.set(id, (aCaminho.current.get(id) ?? 1) - 1);
          primeira = false;
        }
      };
      const feito = fila.current.then(() => executar(operacao, true));
      fila.current = feito;
      return feito;
    };
    void trocar(patch, volta).then((ok) => {
      if (ok) avisar(sinal, texto, () => void trocar(volta, patch));
    });
  };

  const mudarFase = (id: string, patch: FasePatch | null, sinal: string, texto: string): void => {
    if (patch === null) return;
    setFase(id);
    editar<Fase>("career_phases", id, patch as Partial<Fase>, (p) => api.editarFase(token, id, p as FasePatch), sinal, texto);
  };

  const mudarVaga = (v: Vaga, stage: EstagioDaVaga): void => {
    if (v.stage === stage) return;
    setVaga(v.id);
    editar<Vaga>("career_jobs", v.id, moverVaga(v, stage, hoje), (p) => api.editarVaga(token, v.id, p as VagaPatch), stage === "want" ? "←" : "↗", `${v.company} · ${NOMES_DO_ESTAGIO[stage]}`);
  };

  const avancarRequisito = (r: Requisito): void => {
    if (r.level === 2) return;
    setRequisito(r.id);
    editar<Requisito>("career_requirements", r.id, { level: r.level + 1 }, (p) => api.editarRequisito(token, r.id, p.level ?? 0), "+", `${r.title} · ${NIVEIS[r.level + 1]}`);
  };

  const verVaga = (id: string | null): void => {
    if (id !== null) setVaga(id);
    aoSecao("vagas");
  };

  const tocar = (f: FaseVista, key: string): void => {
    const t = f.tarefas.find((x) => x.key === key);
    if (t === undefined || !f.aberta) return;
    if (t.source === "interviews" || t.source === "weeks") {
      verVaga(null);
      return;
    }
    if (t.source === "job") {
      const v = estado.career_jobs.find((x) => x.id === t.job_id);
      if (v === undefined) return;
      setFase(f.fase.id);
      if (v.stage === "want") mudarVaga(v, "sent");
      else if (v.stage === "sent") mudarVaga(v, "want");
      else verVaga(v.id);
      return;
    }
    const patch = tocarTarefa(f, key);
    const tem = patch?.progress?.[key] ?? 0;
    mudarFase(f.fase.id, patch, tem === 0 ? "←" : "✓", `${t.title} · ${tem === 0 ? "reaberto" : t.target > 1 ? `${tem} de ${t.target}` : "feito"}`);
  };

  const concluir = (f: FaseVista, origem: Element | null): void => {
    const patch = concluirFase(f, hoje);
    if (patch === null) return;
    faiscas(origem);
    if (plano.mundos[f.mundo]?.fases.every((x) => x.feita || x === f) === true) pixels.chuva();
    mudarFase(f.fase.id, patch, "✓", `fase feita · ${f.fase.title}`);
    setFase(null);
  };

  if (estado.career_phases.length + estado.career_jobs.length + estado.career_requirements.length === 0) {
    return (
      <Tela rota="carreira" pronta={pronta} classe="vazia29">
        <div className="din-comeco" data-entra>
          <p className="mono kicker">carreira</p>
          <h2 className="tit20">Falta importar o plano.</h2>
          <p>As fases, as vagas e os requisitos vêm da sua pasta de carreira. Rode o script importar-carreira e esta tela se preenche sozinha. O que você marcar aqui nunca é apagado por uma nova importação.</p>
        </div>
      </Tela>
    );
  }

  const contagem: Record<SecaoDaCarreira, string | number> = { plano: `${plano.feitas}/${plano.total}`, vagas: quadro.prontas.length, falta: estado.career_requirements.filter((r) => r.level < 2).length };
  return (
    <Tela rota="carreira" pronta={pronta}>
      <div className="abas29" data-entra>
        <ul className="abas20" role="group" aria-label="Seções">
          {SECOES_DA_CARREIRA.map(([s, nome]) => (
            <li key={s}>
              <button type="button" className={s === secao ? "ativa" : ""} data-dv={s} aria-pressed={s === secao} onClick={() => aoSecao(s)}>
                <Rola>{nome}</Rola>
                <span className="n">{contagem[s]}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="palco20">
        {secao === "plano" && (
          <Plano
            plano={plano}
            sel={fase}
            aoSel={setFase}
            aoTocar={tocar}
            aoRevisar={(f, i) => {
              const patch = revisar(f, i, hoje);
              mudarFase(f.fase.id, patch, "✓", patch?.reviewed_on ? "revisão completa" : "revisão · anotado");
            }}
            aoCompensar={(f) => mudarFase(f.fase.id, compensar(f), "+", `compensado · ${f.fase.compensated + 1} de ${f.fase.exchange_max}`)}
            aoConcluir={concluir}
          />
        )}
        {secao === "vagas" && <Vagas quadro={quadro} vagas={estado.career_jobs} hoje={hoje} meta={meta} metaEntrevistas={metaDeEntrevistas(estado.career_goals)} sel={vaga} aoSel={setVaga} aoMover={mudarVaga} />}
        {secao === "falta" && <Falta estado={estado} sel={requisito} aoSel={setRequisito} aoAvancar={avancarRequisito} aoVaga={verVaga} />}
      </div>
    </Tela>
  );
}

function Gigante({ valor, dados, children }: { valor: number; dados: string; children: ReactNode }) {
  return (
    <div className="gigante-linha">
      <Conta className="gigante" valor={valor} largura={String(valor).length} dados={{ [dados]: valor }} />
      <span className="mono gigante-lado" data-entra>
        {children}
      </span>
    </div>
  );
}

interface PlanoProps {
  plano: Percurso;
  sel: string | null;
  aoSel: (id: string) => void;
  aoTocar: (f: FaseVista, key: string) => void;
  aoRevisar: (f: FaseVista, item: number) => void;
  aoCompensar: (f: FaseVista) => void;
  aoConcluir: (f: FaseVista, origem: Element | null) => void;
}

const portaDe = (id: string): string => `porta-${id}`;

function Plano({ plano, sel, aoSel, aoTocar, aoRevisar, aoCompensar, aoConcluir }: PlanoProps) {
  const escolher = useAtual(aoSel);
  const { caixa, peca } = usePeca((el, sinal) => mapa(el, sinal, { aoEscolher: (id) => escolher.current(id) }));
  const fases = plano.mundos.flatMap((m) => m.fases);
  const porta = plano.mundos.findIndex((m) => portaDe(m.mundo.id) === sel);
  const ultimo = plano.mundos.length - 1;
  const fase = porta >= 0 ? null : (fases.find((f) => f.fase.id === sel) ?? plano.agora);
  const mundoVisto = plano.mundos[fase?.mundo ?? (porta >= 0 ? porta : ultimo)];
  const atual = plano.agora?.mundo ?? ultimo;
  const escolhido = fase?.fase.id ?? (mundoVisto === undefined ? null : portaDe(mundoVisto.mundo.id));
  const nos = plano.mundos.flatMap((m, i) => [
    ...m.fases.map((f, k) => ({ id: f.fase.id, nome: f.fase.title, m: i, k, on: f.feita, aberto: f.aberta, agora: f.agora, outros: f.fase.exchange !== null, porta: false })),
    { id: portaDe(m.mundo.id), nome: i < ultimo ? `porta para ${plano.mundos[i + 1]?.mundo.name ?? ""}` : "fim do ano", m: i, k: m.fases.length, on: m.feito, aberto: m.aberto, agora: false, outros: false, porta: true },
  ]);
  const mundos = plano.mundos.map((m, i) => ({ nome: m.mundo.name, titulo: m.mundo.title, n: m.fases.length + 1, ok: m.fases.filter((f) => f.feita).length, aberto: m.aberto, feito: m.feito, atual: i === atual }));
  usePor(JSON.stringify([mundos, nos, escolhido]), (entrada) => peca.current?.por(mundos, nos, escolhido, entrada));

  return (
    <div className="dv mapa32" data-secao="plano">
      <div className="topo32">
        <Gigante valor={plano.feitas} dados="feitas">
          <span>de {plano.total}</span>
          <span>{plano.feitas === 1 ? "fase feita" : "fases feitas"}</span>
        </Gigante>
        <div className="prog32" data-entra>
          <p className="mono">
            <span>
              mundo {atual + 1} de {plano.mundos.length} · {plano.mundos[atual]?.mundo.title}
            </span>
            <b>{Math.round((plano.feitas / Math.max(1, plano.total)) * 100)}% do ano</b>
          </p>
          <span className="segs" aria-hidden="true">
            {fases.map((f) => (
              <i key={f.fase.id} className={f.feita ? "on" : f.agora ? "on alto" : ""} />
            ))}
          </span>
        </div>
      </div>
      <div className="peca-mapa" ref={caixa} data-entra>
        <canvas role="img" aria-label="mapa das fases do ano" />
        <div className="nos32" role="group" aria-label="Fases" />
      </div>
      <div className="fase32" data-entra>
        {fase !== null ? (
          <PainelDaFase f={fase} plano={plano} aoTocar={aoTocar} aoRevisar={aoRevisar} aoCompensar={aoCompensar} aoConcluir={aoConcluir} />
        ) : (
          mundoVisto !== undefined && (
            <>
              <div>
                <p className="mono">fim de {mundoVisto.mundo.name}</p>
                <h2>{nos.find((n) => n.id === escolhido)?.nome}</h2>
                <p>{mundoVisto.feito ? "porta aberta" : <Faltam n={mundoVisto.fases.filter((f) => !f.feita).length} um="fase" varios="fases" />}</p>
              </div>
              <div>
                <p className="mono cab32">
                  <span>pronto quando</span>
                </p>
                <p>{mundoVisto.mundo.ready_when}</p>
              </div>
            </>
          )
        )}
      </div>
    </div>
  );
}

function Faltam({ n, um, varios }: { n: number; um: string; varios: string }) {
  return (
    <>
      {n === 1 ? "falta" : "faltam"} <b>{n}</b> {n === 1 ? um : varios}
    </>
  );
}

function PainelDaFase({ f, plano, aoTocar, aoRevisar, aoCompensar, aoConcluir }: { f: FaseVista } & Omit<PlanoProps, "sel" | "aoSel">) {
  const { fase } = f;
  const mundo = plano.mundos[f.mundo];
  const troca = fase.exchange;
  const linhas = f.emRevisao && troca !== null
    ? REVISOES[troca].map((nome, i) => ({ chave: `r${i}`, nome, feita: fase.review.includes(i), conta: "", soma: false, aoClicar: () => aoRevisar(f, i) }))
    : f.tarefas.map((t) => ({ chave: t.key, nome: t.title, feita: t.feita, conta: t.source === "interviews" || t.source === "weeks" ? `${t.tem}/${t.target} ↗` : t.target > 1 ? `${t.tem}/${t.target}` : "", soma: t.target > 1, aoClicar: () => aoTocar(f, t.key) }));
  const resta = linhas.filter((l) => !l.feita).length;
  const livre = f.aberta && f.pronta && !f.feita;
  return (
    <>
      <div>
        <p className="mono">
          <span className={f.agora ? "sinal-t" : ""}>{f.feita ? "feita" : f.agora ? "agora" : f.aberta ? "aberta" : "fechada"}</span> · fase {(mundo?.fases.indexOf(f) ?? 0) + 1} de {mundo?.fases.length}
        </p>
        <h2>{fase.title}</h2>
        <p>
          {!f.aberta ? (
            <>
              abre em <b>{diaCurto(mundo?.mundo.start_day ?? fase.due_day)}</b> ou ao terminar <b>{plano.mundos[f.mundo - 1]?.mundo.name}</b>
            </>
          ) : f.feita && fase.reviewed_on !== null ? (
            <>
              passou pela <b>revisão</b>
            </>
          ) : f.feita && fase.compensated > 0 ? (
            <>
              passou por <b>esforço</b>
            </>
          ) : f.feita ? (
            <>
              feita em <b>{diaCurto(fase.done_on ?? fase.due_day)}</b>
            </>
          ) : (
            <>
              prazo: <b>{diaCurto(fase.due_day)}</b> · {troca === null ? "depende de você" : "depende dos outros"}
            </>
          )}
        </p>
      </div>
      <div>
        <p className="mono cab32">
          <span>{f.emRevisao ? "revisão · vale pelo que falta" : "para passar de fase"}</span>
          <b>
            {linhas.length - resta} de {linhas.length}
          </b>
        </p>
        <div className="tarefas32">
          {linhas.map((l) => (
            <button key={l.chave} type="button" className={`l32${l.feita ? " feito" : ""}`} data-tarefa={l.chave} aria-pressed={l.feita} disabled={!f.aberta} onClick={l.aoClicar}>
              <span className="marca" aria-hidden="true">
                {l.feita || !l.soma ? "✓" : "+"}
              </span>
              <span>{l.nome}</span>
              <span className="mono">{l.conta}</span>
            </button>
          ))}
          {troca !== null && !f.emRevisao && !f.feita && (
            <button type="button" className="l32 troca32" disabled={compensar(f) === null} onClick={() => aoCompensar(f)}>
              <span className="marca" aria-hidden="true">
                +
              </span>
              <span>compensar 1: {TROCAS[troca]}</span>
              <span className="mono">
                {fase.compensated} de {fase.exchange_max}
              </span>
            </button>
          )}
        </div>
      </div>
      <button type="button" className="pilula" disabled={!livre} onClick={(e) => aoConcluir(f, e.currentTarget)}>
        <span className="pilula-ic" aria-hidden="true">
          ✓
        </span>
        <span>{!f.aberta ? "Fase fechada" : f.feita ? "Fase concluída" : livre ? "Concluir fase" : `${resta === 1 ? "Falta" : "Faltam"} ${resta} ${resta === 1 ? "tarefa" : "tarefas"}`}</span>
      </button>
    </>
  );
}

function Grupo({ nome, total, children }: { nome: string; total: ReactNode; children: ReactNode }) {
  return (
    <section>
      <header>
        <span className="mono">{nome}</span>
        <b>{total}</b>
      </header>
      {children}
    </section>
  );
}

interface VagasProps {
  quadro: QuadroDeVagas;
  vagas: readonly Vaga[];
  hoje: string;
  meta: number;
  metaEntrevistas: number | null;
  sel: string | null;
  aoSel: (id: string) => void;
  aoMover: (v: Vaga, stage: EstagioDaVaga) => void;
}

const SEGUINTE: Partial<Record<EstagioDaVaga, EstagioDaVaga>> = { want: "sent", sent: "interview", interview: "offer" };
const ACAO: Record<EstagioDaVaga, string> = { want: "Já mandei", sent: "Chamaram", interview: "Veio proposta", offer: "Proposta na mão", closed: "Não deu" };

function Vagas({ quadro: q, vagas, hoje, meta, metaEntrevistas, sel, aoSel, aoMover }: VagasProps) {
  const escolher = useAtual(aoSel);
  const { caixa, peca } = usePeca((el, sinal) => gaveta(el, sinal, { aoEscolher: (id) => escolher.current(id) }));
  const v = vagas.find((x) => x.id === sel) ?? q.prontas[0] ?? q.conversa[0] ?? q.mandadas[0] ?? q.fechadas[0] ?? null;
  const pastas = pastasDaGaveta(q, v).map((x) => ({
    id: x.id,
    on: x.stage !== "want",
    alerta: prazoPerto(x, hoje),
    sel: x.id === v?.id,
    txt: x.company,
    rot: situacao(x, hoje),
    cls: prazoPerto(x, hoje) ? "agora" : "",
    dados: { vaga: x.id },
    aoClicar: () => escolher.current(x.id),
  }));
  usePor(JSON.stringify(pastas), (entrada) => peca.current?.por(pastas, entrada));
  const grupos: [string, Vaga[]][] = [["prontas para mandar", q.prontas], ["em conversa", q.conversa], ["mandadas", q.mandadas], ["não deu", q.fechadas]];
  const segue = v === null ? undefined : SEGUINTE[v.stage];

  return (
    <div className="dv g20" data-secao="vagas">
      <div className="col">
        <Gigante valor={q.faltam} dados="faltam">
          <span>para mandar</span>
          <span>até domingo</span>
        </Gigante>
        <p className="mono sub20" data-entra>
          <b>{q.naSemana}</b> de {meta} nesta semana · <b>{q.prontas.length}</b> {q.prontas.length === 1 ? "pronta" : "prontas"} aqui
        </p>
        <div className="listas20 rolo" data-entra>
          {grupos.map(
            ([nome, lista]) =>
              lista.length > 0 && (
                <Grupo key={nome} nome={nome} total={`${lista.length} ${lista.length === 1 ? "vaga" : "vagas"}`}>
                  {lista.slice(0, LIMITE).map((x) => {
                    const perto = prazoPerto(x, hoje);
                    const proximo = SEGUINTE[x.stage];
                    return (
                      <div key={x.id} className={`v32${x.id === v?.id ? " sel" : ""}`}>
                        <button type="button" className="nome" title={`${x.company} · ${x.role}`} onClick={() => aoSel(x.id)}>
                          {x.company}
                        </button>
                        <Segs f={(x.score ?? 0) / 10} cor={perto ? "alto" : ""} />
                        <b>{x.score === null ? "—" : x.score.toFixed(1).replace(".", ",")}</b>
                        <span className={`mono${perto ? " atencao" : ""}`}>{situacao(x, hoje)}</span>
                        {proximo === undefined ? (
                          <span />
                        ) : (
                          <button type="button" className="bt" aria-label={`${x.company}: marcar ${NOMES_DO_ESTAGIO[proximo]}`} onClick={() => aoMover(x, proximo)}>
                            →
                          </button>
                        )}
                      </div>
                    );
                  })}
                  {lista.length > LIMITE && <p className="mono mais32">mais {lista.length - LIMITE} · ache pela busca, tecla /</p>}
                </Grupo>
              ),
          )}
          {vagas.length === 0 && <p className="com29-vazio">nenhuma vaga importada</p>}
        </div>
        {v !== null && (
          <div className="agua-acoes" data-entra>
            <button type="button" className="pilula" disabled={segue === undefined} onClick={() => segue !== undefined && aoMover(v, segue)}>
              <span className="pilula-ic" aria-hidden="true">
                ↗
              </span>
              <span>{ACAO[v.stage]}</span>
              <span className="mono pilula-hora">{v.company}</span>
            </button>
          </div>
        )}
      </div>
      <Peca caixa={caixa} id="gavetaPeca" rotulo="vagas em uma gaveta de arquivo" />
      <div className="col">
        <p className="mono kicker" data-entra>
          vaga escolhida
        </p>
        {v !== null && (
          <div className="f32" data-entra>
            <h2>{v.company}</h2>
            <p>{v.role}</p>
            <dl>
              <div>
                <dt>andamento</dt>
                <dd className="op32" role="group" aria-label="Andamento">
                  {ESTAGIOS.map((s) => (
                    <button key={s} type="button" className={s === v.stage ? "on" : ""} aria-pressed={s === v.stage} onClick={() => aoMover(v, s)}>
                      {NOMES_DO_ESTAGIO[s]}
                    </button>
                  ))}
                </dd>
              </div>
              {v.mode !== "" && (
                <div>
                  <dt>trabalho</dt>
                  <dd>{v.mode}</dd>
                </div>
              )}
              {v.reason !== "" && (
                <div>
                  <dt>por quê</dt>
                  <dd>{v.reason}</dd>
                </div>
              )}
              {v.url.startsWith("https://") && (
                <div>
                  <dt>página</dt>
                  <dd>
                    <a href={v.url} target="_blank" rel="noreferrer">
                      abrir a vaga ↗
                    </a>
                  </dd>
                </div>
              )}
            </dl>
          </div>
        )}
        <p className="mono kicker solto" data-entra>
          mandadas por semana
        </p>
        <Linhas lista={q.semanas.map((s, i) => ({ rot: i === 3 ? "agora" : diaCurto(s.dia), v: s.n, txt: String(s.n), atual: i === 3 }))} />
        <div className="recorde" data-entra>
          <Conta valor={q.entrevistas} dados={{ entrevistas: q.entrevistas }} />
          <div>
            <em>{q.entrevistas === 1 ? "entrevista este ano" : "entrevistas este ano"}</em>
            <span className="mono">
              {metaEntrevistas === null ? "" : `de ${metaEntrevistas} · `}
              {q.entrevistas === 0 ? "nenhuma ainda" : `uma a cada ${Math.round(q.total / q.entrevistas)} vagas`}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

interface FaltaProps {
  estado: Estado;
  sel: string | null;
  aoSel: (id: string) => void;
  aoAvancar: (r: Requisito) => void;
  aoVaga: (id: string) => void;
}

function Falta({ estado, sel, aoSel, aoAvancar, aoVaga }: FaltaProps) {
  const todos = useMemo(() => doMaisPedido(estado.career_requirements), [estado.career_requirements]);
  const fora = todos.filter((r) => r.level < 2);
  const r = todos.find((x) => x.id === sel) ?? fora[0] ?? todos[0] ?? null;
  const maior = Math.max(1, ...todos.map((x) => x.jobs));
  const entra = ondeEntro(estado.career_jobs, todos);
  const certs = certificados(estado.career_goals);
  const escolher = useAtual(aoSel);
  const { caixa, peca } = usePeca((el, sinal) => fechadura(el, sinal));
  const pinos = todos.slice(0, 10).map((x) => ({ id: x.id, nivel: x.level, txt: x.title, rot: x.level === 2 ? "" : (NIVEIS[x.level] ?? ""), cls: x.level === 0 ? "agora" : "", dados: { req: x.id }, aoClicar: () => escolher.current(x.id) }));
  usePor(JSON.stringify(pinos), (entrada) => peca.current?.por(pinos, entrada));

  return (
    <div className="dv g20" data-secao="falta">
      <div className="col">
        <Gigante valor={fora.length} dados="requisitos">
          <span>{fora.length === 1 ? "requisito" : "requisitos"}</span>
          <span>ainda {fora.length === 1 ? "falta" : "faltam"}</span>
        </Gigante>
        <p className="mono sub20" data-entra>
          {fora[0] === undefined ? (
            <>
              <b>a porta abre</b> · nada falta
            </>
          ) : (
            <>
              mais pedido: <b>{fora[0].title}</b> · em {fora[0].jobs} vagas
            </>
          )}
        </p>
        <div className="listas20 rolo" data-entra>
          {[0, 1, 2].map((nivel) => {
            const lista = todos.filter((x) => x.level === nivel);
            return (
              lista.length > 0 && (
                <Grupo key={nivel} nome={["falta", "tenho em parte", "já tenho"][nivel] ?? ""} total={lista.length}>
                  {lista.map((x) => (
                    <div key={x.id} className={`v32 larga${x.id === r?.id ? " sel" : ""}`}>
                      <button type="button" className="nome" title={x.title} onClick={() => aoSel(x.id)}>
                        {x.title}
                      </button>
                      <Segs f={x.jobs / maior} cor={x.level === 0 ? "alto" : ""} />
                      <b>
                        {x.jobs} <span className="mono">{x.jobs === 1 ? "vaga" : "vagas"}</span>
                      </b>
                      {x.level === 2 ? (
                        <span />
                      ) : (
                        <button type="button" className="bt" aria-label={`avancei em ${x.title}`} onClick={() => aoAvancar(x)}>
                          +
                        </button>
                      )}
                    </div>
                  ))}
                </Grupo>
              )
            );
          })}
          {todos.length === 0 && <p className="com29-vazio">nenhum requisito importado</p>}
        </div>
        {r !== null && (
          <div className="agua-acoes" data-entra>
            <button type="button" className="pilula" disabled={r.level === 2} onClick={() => aoAvancar(r)}>
              <span className="pilula-ic" aria-hidden="true">
                +
              </span>
              <span>{r.level === 2 ? "Já tenho" : "Avancei nisso"}</span>
              <span className="mono pilula-hora">{r.title}</span>
            </button>
          </div>
        )}
      </div>
      <Peca caixa={caixa} id="fechaduraPeca" rotulo="requisitos como pinos de uma fechadura" />
      <div className="col">
        <p className="mono kicker" data-entra>
          onde você já entra
        </p>
        <div className="tiles" data-entra>
          {entra.map((e) => (
            <Azulejo
              key={e.vaga.id}
              t={e.pct === 100 ? 0 : 2}
              num={
                <>
                  {e.pct}
                  <small>%</small>
                </>
              }
              nome={e.vaga.company}
              freq={e.falta === null ? "pode mandar" : `falta ${e.falta}`}
              ok=""
              rotulo={`${e.vaga.company}, ${e.pct}% do que pede`}
              aoClicar={() => aoVaga(e.vaga.id)}
            />
          ))}
        </div>
        {entra.length === 0 && <p className="com29-vazio">nenhuma vaga aberta</p>}
        {certs.length > 0 && (
          <div className="listas20 metas32" data-entra>
            <Grupo nome="certificados mais pedidos" total="vagas">
              {certs.map((c) => (
                <div key={c.id} className="v32 conta32">
                  <span className="nome">{c.title}</span>
                  <Segs f={c.value / Math.max(1, certs[0]?.value ?? 1)} />
                  <b>{c.value}</b>
                </div>
              ))}
            </Grupo>
          </div>
        )}
        <div className="recorde" data-entra>
          <Conta valor={quantoTenho(todos)} />
          <div>
            <em>por cento do que pedem</em>
            <span className="mono">
              você já tem · {todos.length - fora.length} de {todos.length} por inteiro
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
