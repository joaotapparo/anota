import type { QueryClient } from "@tanstack/react-query";
import { compensar, concluirFase, filaDeVagas, metaDaSemana, moverVaga, percurso, revisar, segundaDe, serve, tocarTarefa, type AreaDaVaga, type EstagioDaVaga, type Fase, type FasePatch, type FaseVista, type Percurso, type Requisito, type TriagemPatch, type Vaga, type VagaPatch } from "@anota/shared";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api, type Estado } from "./api";
import { faiscas, pixels } from "./camadas";
import { abreCom, AREAS, bandeja, CONTA_DA_BANDEJA, estudos, FILTROS, filtrar, medidores, metaSemanal, NOMES_DO_ESTAGIO, NOMES_DO_NIVEL, parecida, passa, porDia, quadroDeVagas, resumoDaBusca, REVISOES, ritmo, situacao, TROCAS, type FiltroDeNivel } from "./carreiraVista";
import { diaCurto } from "./dinheiroVista";
import { aplicarLinha, chaveEstado, refrescar, type ChaveDeLinha } from "./estado";
import { fichario } from "./instrumentos/fichario";
import { mapa } from "./instrumentos/mapa";
import { mesa } from "./instrumentos/mesa";
import { Conta, Rola, Tela, useAtual, usePeca, usePor } from "./pecas";

export type SecaoDaCarreira = "plano" | "vagas" | "falta";
export const SECOES_DA_CARREIRA: [SecaoDaCarreira, string][] = [["plano", "plano"], ["vagas", "vagas"], ["falta", "o que falta"]];

const PASSOS_DA_BUSCA = 160;
const NIVEIS = ["falta", "em parte", "tenho"] as const;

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
  aoEstudar: (titulo: string, nota: string) => Promise<() => void>;
}

type Editavel = Fase | Vaga | Requisito;

export function Carreira({ pronta, secao, aoSecao, token, client, estado, hoje, executar, avisar, alvo, aoAbrirAlvo, aoEstudar }: CarreiraProps) {
  const [fase, setFase] = useState<string | null>(null);
  const [vaga, setVaga] = useState<string | null>(null);
  const [andamento, setAndamento] = useState<EstagioDaVaga>("want");
  const [buscando, setBuscando] = useState(false);
  const fila = useRef<Promise<unknown>>(Promise.resolve());
  const aCaminho = useRef(new Map<string, number>());

  const meta = metaSemanal(estado.career_goals);
  const plano = useMemo(() => percurso(estado.career_worlds, estado.career_phases, estado.career_jobs, hoje, meta), [estado.career_worlds, estado.career_phases, estado.career_jobs, hoje, meta]);
  const quadro = useMemo(() => quadroDeVagas(estado.career_jobs, hoje), [estado.career_jobs, hoje]);

  const filaViva = useMemo(() => filaDeVagas(estado.career_jobs, estado.career_requirements, hoje), [estado.career_jobs, estado.career_requirements, hoje]);
  const jobs = useAtual(estado.career_jobs);
  const abrirAlvo = useAtual(aoAbrirAlvo);
  useEffect(() => {
    if (alvo === null) return;
    setVaga(alvo);
    setAndamento(jobs.current.find((v) => v.id === alvo)?.stage ?? "want");
    abrirAlvo.current();
  }, [alvo, abrirAlvo, jobs]);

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
    editar<Vaga>("career_jobs", v.id, moverVaga(v, stage, hoje), (p) => api.editarVaga(token, v.id, p as VagaPatch), stage === "want" ? "←" : "↗", `${v.company} · ${NOMES_DO_ESTAGIO[stage]}`);
  };

  const triarVaga = (v: Vaga, patch: TriagemPatch, texto: string): void => {
    editar<Vaga>("career_jobs", v.id, patch, (p) => api.triarVaga(token, v.id, p as TriagemPatch), "→", `${v.company} · ${texto}`);
  };

  const guardarNiveis = async (niveis: ReadonlyMap<string, number>): Promise<boolean> => {
    const antes = new Map(estado.career_requirements.map((r) => [r.id, r.level]));
    const mudar = (alvos: ReadonlyMap<string, number>) =>
      executar(async () => {
        for (const [id, level] of alvos) aplicarLinha(client, token, "career_requirements", await api.editarRequisito(token, id, level));
        refrescar(client, token);
      }, true);
    const ok = await mudar(niveis);
    if (ok) avisar("✓", "guardado", () => void mudar(new Map([...niveis.keys()].map((id) => [id, antes.get(id) ?? 0]))));
    return ok;
  };

  const buscar = async (): Promise<void> => {
    if (buscando) return;
    setBuscando(true);
    await executar(async () => {
      for (let i = 0; i < PASSOS_DA_BUSCA; i += 1) {
        const b = await api.buscarVagas(token);
        aplicarLinha(client, token, "career_search", b);
        if (b.finished_at !== null || b.error !== null) break;
      }
      refrescar(client, token);
    });
    setBuscando(false);
  };

  const verVaga = (id: string | null, stage: EstagioDaVaga = "want"): void => {
    setVaga(id);
    setAndamento(stage);
    aoSecao("vagas");
  };

  const tocar = (f: FaseVista, key: string): void => {
    const t = f.tarefas.find((x) => x.key === key);
    if (t === undefined || !f.aberta) return;
    if (t.source === "interviews" || t.source === "weeks" || t.source === "sent") {
      verVaga(null, t.source === "interviews" ? "interview" : "want");
      return;
    }
    if (t.source === "job") {
      const v = estado.career_jobs.find((x) => x.id === t.job_id);
      if (v === undefined) return;
      setFase(f.fase.id);
      if (v.stage === "want") mudarVaga(v, "sent");
      else if (v.stage === "sent") mudarVaga(v, "want");
      else verVaga(v.id, v.stage);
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

  const contagem: Record<SecaoDaCarreira, string | number> = { plano: `${plano.feitas}/${plano.total}`, vagas: filaViva.filter((v) => serve(v) || v.resume_ready).length, falta: estado.career_requirements.filter((r) => r.level < 2).length };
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
        {secao === "vagas" && (
          <Vagas estado={estado} fila={filaViva} hoje={hoje} meta={meta} naSemana={quadro.naSemana} sel={vaga} aoSel={setVaga} andamento={andamento} aoAndamento={setAndamento} aoMover={mudarVaga} aoTriar={triarVaga} buscando={buscando} aoBuscar={() => void buscar()} />
        )}
        {secao === "falta" && <Falta estado={estado} fila={filaViva} aoGuardar={guardarNiveis} aoVaga={verVaga} aoEstudar={(r) => void aoEstudar(`Estudar ${r.title}`, r.proof === "" ? "" : `Já tenho: ${r.proof}`).then((desfazer) => avisar("+", `tarefa criada · estudar ${r.title}`, desfazer), () => undefined)} />}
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
    : f.tarefas.map((t) => ({ chave: t.key, nome: t.title, feita: t.feita, conta: t.source !== "manual" && t.source !== "job" ? `${t.tem}/${t.target} ↗` : t.target > 1 ? `${t.tem}/${t.target}` : "", soma: t.target > 1, aoClicar: () => aoTocar(f, t.key) }));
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

const ACAO: Record<EstagioDaVaga, string> = { want: "Mandei", sent: "Chamaram", interview: "Veio proposta", offer: "Proposta na mão", closed: "Voltar para a fila" };
const SEGUINTE: Partial<Record<EstagioDaVaga, EstagioDaVaga>> = { want: "sent", sent: "interview", interview: "offer" };
const LETRAS = [..."stqqssd"];
const NA_LISTA = 80;

interface VagasProps {
  estado: Estado;
  fila: readonly Vaga[];
  hoje: string;
  meta: number;
  naSemana: number;
  sel: string | null;
  aoSel: (id: string | null) => void;
  andamento: EstagioDaVaga;
  aoAndamento: (s: EstagioDaVaga) => void;
  aoMover: (v: Vaga, stage: EstagioDaVaga) => void;
  aoTriar: (v: Vaga, patch: TriagemPatch, texto: string) => void;
  buscando: boolean;
  aoBuscar: () => void;
}

function Vagas({ estado, fila, hoje, meta, naSemana, sel, aoSel, andamento, aoAndamento, aoMover, aoTriar, buscando, aoBuscar }: VagasProps) {
  const [nivel, setNivel] = useState<FiltroDeNivel>("meu");
  const [areas, setAreas] = useState<ReadonlySet<AreaDaVaga>>(new Set());
  const [texto, setTexto] = useState("");
  const lista = useRef<HTMLDivElement>(null);
  const vagas = estado.career_jobs;
  const pilhas = useMemo(() => CONTA_DA_BANDEJA.map((s) => bandeja(vagas, s)), [vagas]);
  const naBandeja = CONTA_DA_BANDEJA.indexOf(andamento);
  const filtrada = useMemo(() => filtrar(naBandeja < 0 ? fila : (pilhas[naBandeja] ?? []), naBandeja < 0 ? nivel : "todas", areas, texto), [fila, pilhas, naBandeja, nivel, areas, texto]);
  const alvo = vagas.find((v) => v.id === sel);
  const daBusca = alvo !== undefined && naBandeja < 0 && !filtrada.vagas.includes(alvo) && fila.includes(alvo) && texto === "" && areas.size === 0;
  const visiveis = daBusca ? [alvo, ...filtrada.vagas] : filtrada.vagas;
  const indice = Math.max(0, visiveis.findIndex((v) => v.id === sel));
  const v = visiveis[indice] ?? null;
  const pessoal = useMemo(() => metaDaSemana(vagas, segundaDe(hoje), meta), [vagas, hoje, meta]);
  const faltam = Math.max(0, pessoal - naSemana);
  const dias = porDia(vagas, hoje);
  const busca = estado.career_search[0];
  const igual = v === null ? null : parecida(v, vagas);
  const situ = v === null ? null : situacao(v, hoje);

  const passarAVez = () => aoSel((visiveis[indice + 1] ?? visiveis[indice - 1])?.id ?? null);
  const aplicar = (x: Vaga, para: EstagioDaVaga) => {
    passarAVez();
    if (x.skipped_on !== null) aoTriar(x, { skipped_on: null }, "voltou para a fila");
    else if (x.stage === "want" && para === "closed") aoTriar(x, { skipped_on: hoje }, "não serve");
    else aoMover(x, para);
  };
  const levar = (para: EstagioDaVaga) => {
    if (v === null || v.stage === para) return;
    const i = CONTA_DA_BANDEJA.indexOf(para);
    if (i < 0) aplicar(v, para);
    else peca.current?.mandar(i + 1, () => aplicar(v, para));
  };
  const atual = useAtual({
    folhear: (passos: number) => {
      const proxima = visiveis[Math.max(0, Math.min(visiveis.length - 1, indice + passos))];
      if (proxima !== undefined) aoSel(proxima.id);
    },
    soltar: (i: number) => {
      const para = CONTA_DA_BANDEJA[i - 1];
      if (para !== undefined) levar(para);
    },
    principal: () => {
      if (v === null) return;
      if (andamento === "closed") {
        if (v.skipped_on !== null) aplicar(v, "want");
        else aplicar(v, "sent");
        return;
      }
      const para = SEGUINTE[v.stage];
      if (para !== undefined) levar(para);
    },
    fora: () => {
      if (andamento !== "closed") levar("closed");
    },
    tarde: () => {
      if (v === null || naBandeja >= 0) return;
      passarAVez();
      aoTriar(v, { later_on: hoje }, "foi para o fim da fila");
    },
    pronto: () => {
      if (v !== null && v.stage === "want") aoTriar(v, { resume_ready: !v.resume_ready }, v.resume_ready ? "currículo a adaptar" : "currículo pronto");
    },
    abrir: () => {
      if (v !== null && v.url.startsWith("https://")) window.open(v.url, "_blank", "noopener,noreferrer");
    },
  });
  const { caixa, peca } = usePeca((el, sinal) => fichario(el, sinal, { aoFolhear: (n) => atual.current.folhear(n), aoSoltar: (i) => atual.current.soltar(i) }));
  const contas = pilhas.map((p) => p.length);
  usePor(JSON.stringify([visiveis.length, indice, contas, naBandeja]), () => peca.current?.por(visiveis.length, indice, contas, naBandeja + 1));

  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || document.querySelector("dialog[open], .boot") !== null) return;
      const alvoDaTecla = e.target instanceof HTMLElement ? e.target : null;
      if (alvoDaTecla !== null && ["INPUT", "TEXTAREA", "SELECT"].includes(alvoDaTecla.tagName)) {
        if (alvoDaTecla.closest(".busca33") !== null && (e.key === "Enter" || e.key === "Escape")) alvoDaTecla.blur();
        return;
      }
      const botao = alvoDaTecla?.closest("button, a") ?? null;
      if (e.key === "Enter" && botao !== null && botao.closest(".fila33, .bandejas33, .redondo33") === null) return;
      const a = atual.current;
      const acoes: Record<string, () => void> = { ArrowRight: () => a.folhear(1), ArrowDown: () => a.folhear(1), ArrowLeft: () => a.folhear(-1), ArrowUp: () => a.folhear(-1), Enter: a.principal, x: a.fora, s: a.tarde, c: a.pronto, o: a.abrir };
      const acao = acoes[e.key.length === 1 ? e.key.toLowerCase() : e.key];
      if (acao === undefined) return;
      e.preventDefault();
      acao();
    };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [atual]);
  useEffect(() => {
    lista.current?.querySelector(".sel")?.scrollIntoView({ block: "nearest" });
  }, [v?.id]);

  const grupo = (nome: string, itens: readonly Vaga[]) =>
    itens.length > 0 && (
      <section key={nome}>
        <header>
          <span>{nome}</span>
          <span>{itens.length}</span>
        </header>
        {itens.slice(0, Math.max(NA_LISTA, itens.findIndex((x) => x.id === v?.id) + 20)).map((x) => {
          const s = situacao(x, hoje);
          return (
            <button key={x.id} type="button" className={x.id === v?.id ? "sel" : ""} title={`${x.company} · ${x.role}`} aria-pressed={x.id === v?.id} onClick={() => aoSel(x.id)}>
              <span>
                {x.company}
                <small>{AREAS[x.area]}</small>
              </span>
              <span className={`mono${s.atencao ? " atencao" : ""}`}>{s.atencao || naBandeja >= 0 ? s.texto : NOMES_DO_NIVEL[x.level]}</span>
            </button>
          );
        })}
      </section>
    );
  const texto33 = (nome: string, tecla: string, acao: () => void) => (
    <button type="button" className="texto33" onClick={acao}>
      {nome} <kbd aria-hidden="true">{tecla}</kbd>
    </button>
  );

  return (
    <div className="dv mesa33" data-secao="vagas">
      <aside className="lado33">
        <Gigante valor={faltam} dados="faltam">
          <span>para mandar</span>
          <span>{hoje === dias[6]?.dia ? "até hoje, domingo" : "até domingo"}</span>
        </Gigante>
        <p className="mono teste33" data-entra title="a meta de 60 por semana está em teste: ela cai quando faltam vagas">
          <b>{naSemana}</b> de {pessoal} · chegam <b>{ritmo(vagas, hoje)}</b> por semana
        </p>
        <div className="semana33" role="img" aria-label={`mandadas por dia: ${dias.map((d) => d.n).join(", ")}`} data-entra>
          {dias.map((d, i) => (
            <div key={d.dia} className={d.dia === hoje ? "hoje" : ""} title={`${d.n} em ${diaCurto(d.dia)}`}>
              <i>
                {Array.from({ length: 5 }, (_, z) => (
                  <u key={z} className={d.n > (z * Math.ceil(meta / 7)) / 5 ? "on" : ""} />
                ))}
              </i>
              {LETRAS[i]}
            </div>
          ))}
        </div>
        <div className="filtros33" data-entra>
          <div className="busca33">
            <input type="search" value={texto} placeholder="empresa, cargo ou certificado" aria-label="Filtrar vagas" autoComplete="off" onChange={(e) => setTexto(e.target.value)} />
          </div>
          <div className="op32" role="group" aria-label="Área">
            {filtrada.areas.map(({ id, n }) => (
              <button key={id} type="button" className={areas.has(id) ? "on" : ""} aria-pressed={areas.has(id)} onClick={() => setAreas((a) => (a.has(id) ? new Set([...a].filter((x) => x !== id)) : new Set([...a, id])))}>
                {AREAS[id]} {n}
              </button>
            ))}
          </div>
          {naBandeja < 0 && (
            <div className="op32" role="group" aria-label="Nível">
              {FILTROS.map(([id, nome]) => (
                <button key={id} type="button" className={nivel === id ? "on" : ""} aria-pressed={nivel === id} onClick={() => setNivel(id)}>
                  {nome}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="fila33" ref={lista} data-entra>
          {naBandeja >= 0 ? grupo(NOMES_DO_ESTAGIO[andamento], visiveis) : [grupo("currículo pronto", visiveis.filter((x) => x.resume_ready)), grupo("novas na fila", visiveis.filter((x) => !x.resume_ready))]}
          {visiveis.length === 0 && <p className="com29-vazio">{texto !== "" || areas.size > 0 ? "nada com esse filtro" : naBandeja >= 0 ? "bandeja vazia" : "fila vazia"}</p>}
        </div>
        <p className={`mono rodape33${busca?.error != null ? " atencao" : ""}`} data-entra>
          <span role="note">{resumoDaBusca(busca, hoje)}</span>
          {busca !== undefined && (busca.finished_at === null || busca.last_day !== hoje) && (
            <button type="button" disabled={buscando} onClick={aoBuscar}>
              {buscando ? "buscando…" : "buscar agora"}
            </button>
          )}
        </p>
      </aside>
      <div className="centro33">
        <div className="palco33" ref={caixa} data-entra>
          <canvas role="img" aria-label="fichário giratório com as vagas e as bandejas de andamento" />
          <article className="ficha33" hidden={v === null} aria-label="Vaga da vez">
            {v !== null && situ !== null && (
              <>
                <div className="topo mono">
                  <span>
                    {indice + 1} de {visiveis.length}
                    {v.target_id !== null && <b> · meta fixa</b>}
                  </span>
                  <span className={situ.atencao ? "atencao" : ""}>{situ.texto}</span>
                </div>
                <h2>{v.company}</h2>
                <p className="cargo">{v.role}</p>
                {igual !== null && <p className="mono atencao">parecida com uma que você mandou em {diaCurto(igual.sent_on ?? hoje)}</p>}
                <dl>
                  <div>
                    <dt>área</dt>
                    <dd>
                      {AREAS[v.area]} · {NOMES_DO_NIVEL[v.level]}
                      {v.place === "remote" ? " · remoto" : v.place === "near" ? " · perto" : v.place === "far" ? " · longe" : ""}
                    </dd>
                  </div>
                  <div>
                    <dt>falta</dt>
                    <dd>{v.requirement_ids.length === 0 ? "anúncio sem requisitos lidos" : estado.career_requirements.filter((r) => r.level === 0 && v.requirement_ids.includes(r.id)).map((r) => r.title).join(" · ") || "nada por completo"}</dd>
                  </div>
                  <div>
                    <dt>pede</dt>
                    <dd title={v.certs}>{v.certs === "" ? "nenhum certificado" : v.certs}</dd>
                  </div>
                  <div>
                    <dt>currículo</dt>
                    <dd>
                      {v.stage === "want" ? (
                        <button type="button" aria-pressed={v.resume_ready} onClick={() => atual.current.pronto()}>
                          {v.resume_ready ? "pronto para mandar" : "falta adaptar"} <kbd aria-hidden="true">c</kbd>
                        </button>
                      ) : (
                        "enviado"
                      )}
                    </dd>
                  </div>
                </dl>
              </>
            )}
          </article>
          <div className="bandejas33" role="group" aria-label="Andamento">
            {CONTA_DA_BANDEJA.map((s, i) => (
              <button
                key={s}
                type="button"
                className={s === andamento ? "on" : ""}
                aria-pressed={s === andamento}
                onClick={() => {
                  aoAndamento(s === andamento ? "want" : s);
                  aoSel(null);
                }}
              >
                <span>{NOMES_DO_ESTAGIO[s]}</span>
                <b>{contas[i]}</b>
              </button>
            ))}
          </div>
        </div>
        <div className="acoes33" data-entra>
          <button type="button" className="redondo33" aria-label="Vaga anterior" disabled={indice === 0} onClick={() => atual.current.folhear(-1)}>
            ←
          </button>
          <button type="button" className="redondo33" aria-label="Próxima vaga" disabled={indice >= visiveis.length - 1} onClick={() => atual.current.folhear(1)}>
            →
          </button>
          <button type="button" className="pilula" disabled={v === null || andamento === "offer"} onClick={() => atual.current.principal()}>
            <span className="pilula-ic" aria-hidden="true">
              ↗
            </span>
            <span>{andamento === "closed" && v !== null && v.skipped_on === null ? "Voltar para mandei" : ACAO[andamento]}</span>
            <span className="mono pilula-hora">enter</span>
          </button>
          {v?.url.startsWith("https://") === true && texto33("abrir anúncio", "o", () => atual.current.abrir())}
          {v !== null && andamento === "want" && texto33("deixar para depois", "s", () => atual.current.tarde())}
          {v !== null && andamento !== "closed" && texto33(andamento === "want" ? "não serve" : "não deu", "x", () => atual.current.fora())}
          {v !== null && andamento === "sent" && (
            <button type="button" className="texto33" onClick={() => aplicar(v, "want")}>
              não mandei ainda
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

interface FaltaProps {
  estado: Estado;
  fila: readonly Vaga[];
  aoGuardar: (niveis: ReadonlyMap<string, number>) => Promise<boolean>;
  aoVaga: (id: string) => void;
  aoEstudar: (r: Requisito) => void;
}

function Falta({ estado, fila, aoGuardar, aoVaga, aoEstudar }: FaltaProps) {
  const [simulados, setSimulados] = useState<ReadonlyMap<string, number>>(new Map());
  const [sel, setSel] = useState<{ tipo: "requisito" | "medidor"; id: string } | null>(null);
  const requisitos = useMemo(() => estado.career_requirements.toSorted((a, b) => a.level - b.level || a.title.localeCompare(b.title)), [estado.career_requirements]);
  const reais = useMemo(() => new Map(requisitos.map((r) => [r.id, r.level])), [requisitos]);
  const mudancas = useMemo(() => new Map([...simulados].filter(([id, n]) => reais.has(id) && reais.get(id) !== n)), [simulados, reais]);
  const niveis = useMemo(() => new Map([...reais, ...mudancas]), [reais, mudancas]);
  const naMesa = useMemo(() => medidores(estado.career_targets, estado.career_jobs, fila, estado.cursor.slice(0, 10)), [estado.career_targets, estado.career_jobs, fila, estado.cursor]);
  const { abre, de } = abreCom(fila, niveis);
  const ganho = abre - abreCom(fila, reais).abre;
  const dicas = useMemo(() => estudos(fila, requisitos), [fila, requisitos]);
  const medidor = sel?.tipo === "medidor" ? naMesa.find((m) => m.id === sel.id) : undefined;
  const r = medidor === undefined ? (requisitos.find((x) => x.id === sel?.id) ?? dicas[0]?.requisito ?? requisitos[0]) : undefined;

  const mexer = (id: string, nivel: number) => {
    setSel({ tipo: "requisito", id });
    setSimulados((m) => new Map([...m, [id, nivel]]));
  };
  const atual = useAtual({ mexer, tocar: (id: string) => setSel({ tipo: "requisito", id }) });
  const { caixa, peca } = usePeca((el, sinal) => mesa(el, sinal, { aoMexer: (id, n) => atual.current.mexer(id, n), aoTocar: (id) => atual.current.tocar(id) }));
  const controles = requisitos.map((x) => ({ id: x.id, nivel: niveis.get(x.id) ?? 0, real: x.level }));
  const colunas = naMesa.map((m) => ({ id: m.id, pede: m.pede, passa: passa(m.pede, niveis) }));
  usePor(JSON.stringify([controles, colunas, r?.id]), () => peca.current?.por(controles, colunas, r?.id ?? null));

  const estudar = r !== undefined ? (r.level < 2 ? r : undefined) : requisitos.find((x) => medidor?.pede.includes(x.id) === true && x.level === 0);
  const faltaNela = medidor?.pede.filter((id) => (niveis.get(id) ?? 0) === 0) ?? [];
  return (
    <div className="dv som33" data-secao="falta">
      <div className="topo33">
        <Gigante valor={abre} dados="abre">
          <span>de {de} vagas lidas</span>
          <span>{mudancas.size > 0 ? `simulando · ${ganho < 0 ? "−" : "+"}${Math.abs(ganho)}` : "em que nada falta de vez"}</span>
        </Gigante>
        <div data-entra>
          <p className="mono cab32">
            <span>o estudo que mais abre vagas</span>
            <span>clique para simular</span>
          </p>
          <div className="dicas33">
            {dicas.map((d) => {
              const ligado = mudancas.has(d.requisito.id);
              return (
                <button key={d.requisito.id} type="button" className={ligado ? "on" : ""} aria-pressed={ligado} onClick={() => mexer(d.requisito.id, ligado ? d.requisito.level : 1)}>
                  <b>+{d.ganho}</b>
                  <span>
                    {d.requisito.title}
                    <span className="mono">
                      {d.pedem} {d.pedem === 1 ? "vaga pede" : "vagas pedem"}
                    </span>
                  </span>
                </button>
              );
            })}
            {dicas.length === 0 && <p>nada falta por completo</p>}
          </div>
        </div>
      </div>
      <div className="palco33" ref={caixa} data-entra>
        <canvas role="img" aria-label="mesa de som: um controle por habilidade e um medidor por vaga" />
        <div className="medidores33" role="group" aria-label="Metas e vagas prontas">
          {naMesa.map((m) => (
            <button key={m.id} type="button" className={`${passa(m.pede, niveis) ? "passa" : ""}${m.id === medidor?.id ? " sel" : ""}`} title={`${m.nome} · ${m.cargo}`} aria-pressed={m.id === medidor?.id} aria-label={`${m.nome}, ${m.pede.length === 0 ? "sem requisitos lidos" : passa(m.pede, niveis) ? "nada falta de vez" : "ainda falta"}`} onClick={() => setSel({ tipo: "medidor", id: m.id })}>
              <span>{m.nome}</span>
            </button>
          ))}
        </div>
        <div className="controles33" role="group" aria-label="Habilidades">
          {requisitos.map((x) => (
            <div key={x.id} data-h={x.id} className={x.id === r?.id ? "sel" : ""} role="slider" tabIndex={0} aria-orientation="vertical" aria-valuemin={0} aria-valuemax={2} aria-valuenow={niveis.get(x.id) ?? 0} aria-valuetext={NIVEIS[niveis.get(x.id) ?? 0]} aria-label={x.title}>
              <span>{x.title}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="fase32" data-entra>
        {medidor !== undefined ? (
          <>
            <div>
              <p className="mono">{medidor.meta ? (medidor.aberta === null ? "meta fixa · sem vaga para você agora" : "meta fixa · tem vaga aberta") : "currículo pronto"}</p>
              <h2>{medidor.nome}</h2>
              <p>{medidor.cargo}</p>
              {medidor.aberta !== null && (
                <button type="button" className="texto33" onClick={() => aoVaga(medidor.aberta?.id ?? "")}>
                  ver a vaga →
                </button>
              )}
            </div>
            <div>
              <p className="mono cab32">
                <span>o que ela pede</span>
                <b>
                  {medidor.pede.length - faltaNela.length} de {medidor.pede.length}
                </b>
              </p>
              <p className="pede33">
                {requisitos
                  .filter((x) => medidor.pede.includes(x.id))
                  .map((x) => (
                    <button key={x.id} type="button" className={faltaNela.includes(x.id) ? "nao" : ""} onClick={() => setSel({ tipo: "requisito", id: x.id })}>
                      {x.title} · {NIVEIS[niveis.get(x.id) ?? 0]}
                    </button>
                  ))}
              </p>
            </div>
          </>
        ) : (
          r !== undefined && (
            <>
              <div>
                <p className="mono">{mudancas.has(r.id) ? "e se" : "hoje"}</p>
                <h2>{r.title}</h2>
                <div className="op32" role="group" aria-label="Quanto sei">
                  {NIVEIS.map((nome, n) => (
                    <button key={nome} type="button" className={niveis.get(r.id) === n ? "on" : ""} aria-pressed={niveis.get(r.id) === n} onClick={() => mexer(r.id, n)}>
                      {nome}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="mono cab32">
                  <span>quem pede</span>
                  <b>{fila.filter((v) => serve(v) && v.requirement_ids.includes(r.id)).length} na fila</b>
                </p>
                <p className="pede33">
                  {naMesa
                    .filter((m) => m.pede.includes(r.id))
                    .map((m) => (
                      <button key={m.id} type="button" className={passa(m.pede, niveis) ? "" : "nao"} onClick={() => setSel({ tipo: "medidor", id: m.id })}>
                        {m.nome}
                      </button>
                    ))}
                </p>
                <p className="mono prova33">{r.proof === "" ? "nada registrado ainda" : `você já tem: ${r.proof}`}</p>
              </div>
            </>
          )
        )}
        <div className="fim33">
          {mudancas.size > 0 && (
            <button type="button" className="texto33" onClick={() => setSimulados(new Map())}>
              desfazer a simulação
            </button>
          )}
          {mudancas.size > 0 ? (
            <button type="button" className="pilula" onClick={() => void aoGuardar(mudancas).then((ok) => ok && setSimulados(new Map()))}>
              <span className="pilula-ic" aria-hidden="true">
                ✓
              </span>
              <span>Já sei isso</span>
            </button>
          ) : (
            <button type="button" className="pilula" disabled={estudar === undefined} onClick={() => estudar !== undefined && aoEstudar(estudar)}>
              <span className="pilula-ic" aria-hidden="true">
                +
              </span>
              <span>{estudar === undefined ? "Nada a estudar" : "Criar tarefa"}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
