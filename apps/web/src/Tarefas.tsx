import type { QueryClient } from "@tanstack/react-query";
import { DIAS_CURTOS, diaSemana, somarDias, type DetalhePut, type Tarefa, type TarefaPatch } from "@anota/shared";
import { useMemo } from "react";
import type { Estado } from "./api";
import { Compras } from "./Compras";
import type { Estagio } from "./comum";
import { Ficha } from "./Ficha";
import { feitasPorDia, tempoCurto } from "./inicioVista";
import { engrenagens, type Engrenagem } from "./instrumentos/engrenagens";
import { Azulejo, Conta, Linhas, Marca, Peca, Rola, Tela, useAtual, usePeca, usePor } from "./pecas";
import { conjunto, codigoArea, dois, grupos, idVista, type Dia, type TarefaVista, type Vista } from "./vista";

export type AreaFiltrada = string | null;

interface TarefasProps {
  pronta: boolean;
  token: string;
  client: QueryClient;
  estado: Estado;
  hoje: string;
  dia: Dia;
  offset: number;
  vista: Vista | "compras";
  areaF: AreaFiltrada;
  cabe: number | null;
  daVista: TarefaVista[];
  visiveis: TarefaVista[];
  soltas: TarefaVista[];
  contagens: { hoje: number; proximos: number; inbox: number; todas: number; compras: number; projeto: (id: string) => number };
  duracao: (id: string) => number;
  sel: string | null;
  ficha: boolean;
  novas: readonly string[];
  saindo: readonly string[];
  estagios: Record<string, Estagio>;
  ocupado: boolean;
  nomeDaArea: (id: string) => string;
  nomeDoProjeto: (id: string) => string;
  detalhe: (t: Tarefa) => DetalhePut;
  executar: (operacao: () => Promise<void>, refazer?: boolean) => Promise<boolean>;
  avisar: (sinal: string, texto: string, desfazer?: () => void) => void;
  aoVista: (v: Vista | "compras") => void;
  aoArea: (id: string) => void;
  aoCabe: (m: number | null) => void;
  aoAnotar: () => void;
  aoSelecionar: (id: string) => void;
  aoFecharFicha: () => void;
  aoAlternar: (id: string) => void;
  aoAdiar: (id: string) => void;
  aoMover: (id: string, area: string) => void;
  aoAlterar: (id: string, patch: TarefaPatch, rotulo: string) => void;
  aoDuplicar: (id: string) => void;
  aoExcluir: (id: string) => void;
  aoDetalhar: (t: Tarefa, campos: Partial<DetalhePut>) => void;
}

const TEMPOS: [number, 0 | 2][] = [[15, 0], [30, 2], [60, 2]];
const repeticao = (t: Tarefa): string | null => (t.recurrence === null ? null : `Repete ${t.recurrence === "daily" ? "diária" : t.recurrence.startsWith("weekly:") ? "semanal" : "mensal"}`);

function comUnidade(m: number) {
  return m < 60 ? (
    <>
      {m}
      <small>min</small>
    </>
  ) : (
    tempoCurto(m)
  );
}

export function Tarefas(p: TarefasProps) {
  const { vista, estado, contagens } = p;
  const id = vista === "compras" ? "compras" : idVista(vista);
  const abas: { v: Vista | "compras"; id: string; nome: string; n: number }[] = [
    { v: "hoje", id: "hoje", nome: "hoje", n: contagens.hoje },
    { v: "proximos", id: "proximos", nome: "próximos", n: contagens.proximos },
    { v: "inbox", id: "inbox", nome: "inbox", n: contagens.inbox },
    { v: "todas", id: "todas", nome: "todas", n: contagens.todas },
    ...estado.projects
      .filter((x) => !x.archived)
      .map((x) => {
        const v: Vista = { tipo: "project", id: x.id };
        return { v, id: idVista(v), nome: x.name.toLowerCase(), n: contagens.projeto(x.id) };
      }),
    { v: "compras", id: "compras", nome: "compras", n: contagens.compras },
  ];
  const aberta = p.ficha && p.sel !== null ? p.visiveis.find((t) => t.tarefa.id === p.sel) : undefined;
  return (
    <Tela rota="tarefas" pronta={p.pronta} classe={aberta === undefined ? "" : "com-ficha"}>
      <ul className="abas20" id="abas" data-entra>
        {abas.map((a) => (
          <li key={a.id}>
            <button type="button" className={a.id === id ? "aba ativa" : "aba"} data-vista={a.id} aria-current={a.id === id ? "true" : undefined} onClick={() => p.aoVista(a.v)}>
              <Rola>{a.nome}</Rola>
              <span className="n">{dois(a.n)}</span>
            </button>
          </li>
        ))}
      </ul>
      {vista === "compras" ? <Compras token={p.token} client={p.client} estado={estado} hoje={p.hoje} offset={p.offset} executar={p.executar} avisar={p.avisar} /> : <Lista key={id} {...p} vista={vista} />}
      {aberta !== undefined && (
        <Ficha
          key={aberta.tarefa.id}
          v={aberta}
          areas={estado.areas}
          projetos={estado.projects}
          dia={p.dia}
          hoje={p.hoje}
          offset={p.offset}
          ocupado={p.ocupado}
          nomeDaArea={p.nomeDaArea}
          nomeDoProjeto={p.nomeDoProjeto}
          detalhe={p.detalhe(aberta.tarefa)}
          aoFechar={p.aoFecharFicha}
          aoAlternar={() => p.aoAlternar(aberta.tarefa.id)}
          aoAdiar={() => p.aoAdiar(aberta.tarefa.id)}
          aoDetalhar={(campos) => p.aoDetalhar(aberta.tarefa, campos)}
          aoAlterar={(patch, rotulo) => p.aoAlterar(aberta.tarefa.id, patch, rotulo)}
          aoDuplicar={() => p.aoDuplicar(aberta.tarefa.id)}
          aoExcluir={() => p.aoExcluir(aberta.tarefa.id)}
        />
      )}
    </Tela>
  );
}

function Lista(p: TarefasProps & { vista: Vista }) {
  const { vista, daVista, visiveis, areaF, cabe, duracao, estado, soltas } = p;
  const abertas = visiveis.filter((t) => !t.feita);
  const feitas = visiveis.length - abertas.length;
  const atrasadas = abertas.filter((t) => t.classe === "atrasada").length;
  const somar = (ts: readonly TarefaVista[]): number => ts.reduce((s, t) => s + duracao(t.tarefa.id), 0);
  const areas = estado.areas.toSorted((a, b) => a.sort - b.sort || a.name.localeCompare(b.name));
  const listas = grupos(vista, visiveis, p.nomeDaArea);

  const cabeNoTempo = (t: TarefaVista): boolean => cabe === null || duracao(t.tarefa.id) <= cabe;
  const base = vista === "inbox" ? conjunto("todas", soltas) : daVista;
  const engrenagem = (id: string, txt: string, ts: readonly TarefaVista[], rot?: string): Omit<Engrenagem, "aoClicar"> => {
    const vistas = ts.filter(cabeNoTempo);
    const a = vistas.filter((t) => !t.feita);
    const prontas = vistas.length - a.length;
    return { id, txt, rot: rot ?? `${prontas} de ${vistas.length}`, abertas: a.length, frac: vistas.length === 0 ? 0 : prontas / vistas.length, atraso: a.some((t) => t.classe === "atrasada"), ativa: areaF === id, cls: "area21" };
  };
  const daEngrenagem = (id: string): TarefaVista[] => base.filter((t) => !t.inbox && t.area === id);
  const todas = areas.map((a) => engrenagem(a.id, a.name, daEngrenagem(a.id)));
  const cheias = todas.filter((e) => daEngrenagem(e.id).length > 0);
  const pecas = [...(vista === "inbox" && daVista.length > 0 ? [engrenagem("inbox", "Inbox", daVista, "para organizar")] : []), ...(cheias.length === 0 ? todas : cheias)];

  const escolher = useAtual(p.aoArea);
  const { caixa, peca } = usePeca((el, sinal) => engrenagens(el, sinal, { aoEscolher: (id) => escolher.current(id) }));
  usePor(JSON.stringify(pecas), (entrada) =>
    peca.current?.por(
      pecas.map((e) => ({ ...e, nome: `filtrar por ${e.txt}`, dados: { area: e.id }, aoClicar: () => escolher.current(e.id) })),
      entrada,
    ),
  );

  const daArea = daVista.filter((t) => !t.feita && (areaF === null || (areaF === "inbox" ? t.inbox : t.area === areaF)));
  const sete = useMemo(() => Array.from({ length: 7 }, (_, i) => somarDias(p.hoje, i - 6)), [p.hoje]);
  const prontas = useMemo(() => feitasPorDia(estado.tasks, sete, p.offset), [estado.tasks, sete, p.offset]);
  const filtros = [areaF === null ? null : areaF === "inbox" ? "inbox" : p.nomeDaArea(areaF).toLowerCase(), cabe === null ? null : `até ${tempoCurto(cabe)}`].filter((x) => x !== null);
  const lugar = vista === "hoje" ? "para hoje" : vista === "proximos" ? "já marcadas" : vista === "inbox" ? "sem lugar" : vista === "todas" ? "ao todo" : "no projeto";

  return (
    <div className="g20 tar21">
      <div className="col">
        <div className="gigante-linha">
          <Conta id="tarNum" className="gigante" valor={abertas.length} fmt={(v) => dois(Math.round(v))} largura={2.6} />
          <span className="mono gigante-lado" data-entra>
            <span>{abertas.length === 1 ? "aberta" : "abertas"}</span>
            <span>{lugar}</span>
            <span className="sinal-t">{atrasadas === 0 ? "" : `${atrasadas} ${atrasadas === 1 ? "atrasada" : "atrasadas"}`}</span>
          </span>
        </div>
        <p className="mono sub20" id="tarSub" data-entra>
          {abertas.length === 0 ? (
            "nada aberto aqui"
          ) : vista === "inbox" ? (
            "escolha uma área e a nota sai daqui"
          ) : (
            <>
              {abertas.length === 1 ? "leva " : "levam "}
              <b>{tempoCurto(somar(abertas))}</b>
              {feitas > 0 && ` · ${feitas} de ${visiveis.length} feitas`}
            </>
          )}
        </p>
        <div className="rolo" id="lista">
          {filtros.length > 0 && (
            <p className="mono filtro13">
              {`só ${filtros.join(" e ")} `}
              <button
                type="button"
                onClick={() => {
                  if (areaF !== null) p.aoArea(areaF);
                  if (cabe !== null) p.aoCabe(cabe);
                }}
              >
                × tirar filtro
              </button>
            </p>
          )}
          {listas.length === 0 && <p className="mono grupo-rot vazio21 lista-vazia">nada por aqui</p>}
          {listas.map(([nome, ts, tipo]) => {
            const soma = somar(ts.filter((t) => !t.feita));
            return (
              <section key={nome} data-grupo={tipo === "" ? "abertas" : tipo}>
                <header className="mono grupo-rot">
                  <span>{nome}</span>
                  <b>{soma === 0 ? dois(ts.length) : tempoCurto(soma)}</b>
                </header>
                {ts.map((t) => (
                  <Linha key={t.tarefa.id} t={t} p={p} areas={areas} />
                ))}
              </section>
            );
          })}
        </div>
        <div className="agua-acoes" data-entra>
          <button type="button" className="pilula" onClick={p.aoAnotar}>
            <span className="pilula-ic">+</span>
            <Rola>Anotar</Rola>
            <span className="mono pilula-hora">n</span>
          </button>
        </div>
      </div>
      <Peca caixa={caixa} id="areasPeca" rotulo="tarefas abertas por área" />
      <div className="col tar-lado">
        <p className="mono kicker" data-entra>
          se eu tiver
        </p>
        <div className="tiles" id="cabeLista" data-entra>
          {TEMPOS.map(([m, t]) => {
            const quais = daArea.filter((x) => duracao(x.tarefa.id) <= m);
            return (
              <Azulejo
                key={m}
                t={t}
                num={comUnidade(m === 60 ? 60 : m)}
                nome={quais.length === 0 ? "não cabe nada" : quais.length === 1 ? "cabe uma" : `cabem ${quais.length}`}
                freq={quais[0]?.titulo ?? "pegue mais tempo"}
                ok={cabe === m ? "✓" : "↗"}
                on={cabe === m}
                rotulo={`só o que cabe em ${m} minutos`}
                dados={{ cabe: String(m) }}
                aoClicar={() => p.aoCabe(m)}
              />
            );
          })}
          <Azulejo t={0} num={comUnidade(somar(daArea))} nome="tudo que falta" freq={cabe === null ? "sem limite" : "tirar o limite"} ok={cabe === null ? "✓" : "×"} rotulo="mostrar tudo" aoClicar={() => cabe !== null && p.aoCabe(cabe)} />
        </div>
        <p className="mono kicker" data-entra>
          feitas por dia
        </p>
        <Linhas id="barrinhas" lista={sete.map((d, i) => ({ rot: DIAS_CURTOS[diaSemana(d)] ?? "", v: prontas[i] ?? 0, txt: String(prontas[i] === 0 ? "" : (prontas[i] ?? "")), atual: i === 6 }))} />
        <div className="recorde" data-entra>
          <Conta id="feitasNum" valor={prontas.reduce((a, b) => a + b, 0)} />
          <div>
            <em>{prontas.reduce((a, b) => a + b, 0) === 1 ? "feita na semana" : "feitas na semana"}</em>
            <span className="mono">contando hoje</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function Linha({ t, p, areas }: { t: TarefaVista; p: TarefasProps & { vista: Vista }; areas: Estado["areas"] }) {
  const id = t.tarefa.id;
  const feita = t.feita || p.estagios[id] !== undefined;
  const triar = !t.feita && (p.vista === "inbox" || t.area === null);
  const repete = repeticao(t.tarefa);
  const classes = ["tarefa", triar ? "solta21" : "", feita ? "feita" : "", t.classe === "atrasada" && !t.feita ? "atrasada" : "", p.sel === id ? "sel" : "", p.novas.includes(id) ? "nova" : "", p.saindo.includes(id) ? "saindo" : ""];
  return (
    <div className={classes.filter(Boolean).join(" ")} data-id={id} onClick={() => p.aoSelecionar(id)}>
      <button
        type="button"
        className="check"
        aria-label={t.feita ? "Reabrir" : "Concluir"}
        data-alternar={id}
        onClick={(e) => {
          e.stopPropagation();
          p.aoAlternar(id);
        }}
      >
        <Marca />
      </button>
      <button type="button" className="titulo" title={t.titulo}>
        <span className="titulo-tarefa">{t.titulo}</span>
        {repete !== null && (
          <svg viewBox="0 0 12 12" role="img">
            <title>{repete}</title>
            <path d="M2 4.5h6.5L6.5 2.5M10 7.5H3.5l2 2" />
          </svg>
        )}
        {t.tarefa.notes !== "" && (
          <svg viewBox="0 0 12 12" role="img">
            <title>Tem nota</title>
            <path d="M2.5 2.5h7v7h-7zM4 5h4M4 7h2.5" />
          </svg>
        )}
      </button>
      {triar ? (
        <span className="tri21">
          {(t.hora ?? t.quando ?? t.atraso) !== null && <span className="mono hora">{t.atraso ?? t.hora ?? t.quando}</span>}
          {areas.map((a) => (
            <button
              key={a.id}
              type="button"
              className="tri-ar"
              title={`Mover para ${a.name}`}
              aria-label={`Mover para ${a.name}`}
              data-destino={a.id}
              onClick={(e) => {
                e.stopPropagation();
                p.aoMover(id, a.id);
              }}
            >
              {codigoArea(a.name).toLowerCase()}
            </button>
          ))}
        </span>
      ) : (
        <>
          <span className="mono meta">{t.inbox ? "inbox" : t.projeto !== null && p.vista !== "todas" && typeof p.vista === "string" ? p.nomeDoProjeto(t.projeto).toLowerCase() : t.area === null ? "" : p.nomeDaArea(t.area).toLowerCase()}</span>
          <span className="mono hora">{t.atraso ?? t.hora ?? t.quando ?? (t.tarefa.pinned || t.classe === "hoje" ? "hoje" : "—")}</span>
          <span className="mono dur">{tempoCurto(p.duracao(id))}</span>
          {t.feita ? (
            <span />
          ) : (
            <button
              type="button"
              className="g18-t"
              title="deixar para amanhã"
              aria-label={`deixar ${t.titulo} para amanhã`}
              onClick={(e) => {
                e.stopPropagation();
                p.aoAdiar(id);
              }}
            >
              →
            </button>
          )}
        </>
      )}
    </div>
  );
}
