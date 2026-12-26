import type { QueryClient } from "@tanstack/react-query";
import { DIAS_CURTOS, diaSemana, somarDias, type DetalhePut, type Tarefa, type TarefaPatch } from "@anota/shared";
import { useMemo, useState } from "react";
import type { Estado } from "./api";
import { Compras } from "./Compras";
import type { Estagio } from "./comum";
import { Ficha } from "./Ficha";
import { feitasPorDia, tempoCurto } from "./inicioVista";
import { engrenagens, type Engrenagem } from "./instrumentos/engrenagens";
import { Conta, Linhas, Marca, Peca, Rola, Tela, useAtual, usePeca, usePor } from "./pecas";
import { TomateDoCiclo } from "./Pomodoro";
import { codigoArea, dois, grupos, idVista, SEM_AREA, semArea, type Dia, type TarefaVista, type Vista } from "./vista";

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
  pomodoro: { tempo: string; nome: string; nota: string; correndo: boolean; focos: number };
  daVista: TarefaVista[];
  visiveis: TarefaVista[];
  contagens: { abertas: number; semArea: number; compras: number; projeto: (id: string) => number };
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
  aoPomodoro: () => void;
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

const LIMITE_SEM_DATA = 10;
const repeticao = (t: Tarefa): string | null => (t.recurrence === null ? null : `Repete ${t.recurrence === "daily" ? "diária" : t.recurrence.startsWith("weekly:") ? "semanal" : "mensal"}`);

export function Tarefas(p: TarefasProps) {
  const { vista, estado, contagens } = p;
  const id = vista === "compras" ? "compras" : idVista(vista);
  const abas: { v: Vista | "compras"; id: string; nome: string; n: number }[] = [
    { v: "abertas", id: "abertas", nome: "abertas", n: contagens.abertas },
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
  const { vista, daVista, visiveis, areaF, duracao, estado } = p;
  const [tudo, setTudo] = useState(false);
  const abertas = visiveis.filter((t) => !t.feita);
  const feitas = visiveis.length - abertas.length;
  const atrasadas = abertas.filter((t) => t.classe === "atrasada").length;
  const somar = (ts: readonly TarefaVista[]): number => ts.reduce((s, t) => s + duracao(t.tarefa.id), 0);
  const areas = estado.areas.toSorted((a, b) => a.sort - b.sort || a.name.localeCompare(b.name));
  const listas = grupos(visiveis);

  const soltas = daVista.filter((t) => !t.feita && semArea(t));
  const engrenagem = (id: string, txt: string, ts: readonly TarefaVista[], rot?: string): Omit<Engrenagem, "aoClicar"> => {
    const a = ts.filter((t) => !t.feita);
    const prontas = ts.length - a.length;
    return { id, txt, rot: rot ?? `${prontas} de ${ts.length}`, abertas: a.length, frac: ts.length === 0 ? 0 : prontas / ts.length, atraso: a.some((t) => t.classe === "atrasada"), ativa: areaF === id, cls: "area21" };
  };
  const daEngrenagem = (id: string): TarefaVista[] => daVista.filter((t) => t.area === id);
  const todas = areas.map((a) => engrenagem(a.id, a.name, daEngrenagem(a.id)));
  const cheias = todas.filter((e) => daEngrenagem(e.id).length > 0);
  const pecas = [...(soltas.length > 0 ? [engrenagem(SEM_AREA, "Sem área", soltas, "para organizar")] : []), ...(cheias.length === 0 ? todas : cheias)];

  const escolher = useAtual(p.aoArea);
  const { caixa, peca } = usePeca((el, sinal) => engrenagens(el, sinal, { aoEscolher: (id) => escolher.current(id) }));
  usePor(JSON.stringify(pecas), (entrada) =>
    peca.current?.por(
      pecas.map((e) => ({ ...e, nome: `filtrar por ${e.txt}`, dados: { area: e.id }, aoClicar: () => escolher.current(e.id) })),
      entrada,
    ),
  );

  const sete = useMemo(() => Array.from({ length: 7 }, (_, i) => somarDias(p.hoje, i - 6)), [p.hoje]);
  const prontas = useMemo(() => feitasPorDia(estado.tasks, sete, p.offset), [estado.tasks, sete, p.offset]);
  const filtro = areaF === null ? null : areaF === SEM_AREA ? "sem área" : p.nomeDaArea(areaF).toLowerCase();
  const lugar = typeof vista === "object" ? "no projeto" : "ao todo";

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
          ) : (
            <>
              {abertas.length === 1 ? "leva " : "levam "}
              <b>{tempoCurto(somar(abertas))}</b>
              {feitas > 0 && ` · ${feitas} de ${visiveis.length} feitas`}
            </>
          )}
        </p>
        <div className="rolo" id="lista">
          {areaF !== null && (
            <p className="mono filtro13">
              {`só ${filtro ?? ""} `}
              <button type="button" onClick={() => p.aoArea(areaF)}>
                × tirar filtro
              </button>
            </p>
          )}
          {listas.length === 0 && <p className="mono grupo-rot vazio21 lista-vazia">nada por aqui</p>}
          {listas.map(([nome, ts, tipo]) => {
            const soma = somar(ts.filter((t) => !t.feita));
            const curto = tipo === "semdata" && !tudo && ts.length > LIMITE_SEM_DATA && !ts.slice(LIMITE_SEM_DATA).some((t) => t.tarefa.id === p.sel);
            return (
              <section key={nome} data-grupo={tipo}>
                <header className="mono grupo-rot">
                  <span>{nome}</span>
                  <b>{soma === 0 ? dois(ts.length) : tempoCurto(soma)}</b>
                </header>
                {(curto ? ts.slice(0, LIMITE_SEM_DATA) : ts).map((t) => (
                  <Linha key={t.tarefa.id} t={t} p={p} areas={areas} />
                ))}
                {curto && (
                  <button type="button" className="mono mais32" onClick={() => setTudo(true)}>
                    {`+ mostrar mais ${ts.length - LIMITE_SEM_DATA}`}
                  </button>
                )}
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
        <button type="button" id="pomoLado" className={p.pomodoro.correndo ? "correndo" : ""} aria-label={`abrir o pomodoro: ${p.pomodoro.nome}, ${p.pomodoro.tempo}`} onClick={p.aoPomodoro} data-entra>
          <TomateDoCiclo focos={p.pomodoro.focos} />
          <span className="pomo32-txt">
            <span className="mono freq">{`pomodoro · ${p.pomodoro.nota}`}</span>
            <b>{p.pomodoro.tempo}</b>
            <span className="nome">
              <span>{p.pomodoro.nome}</span>
              <i aria-hidden="true">→</i>
            </span>
          </span>
        </button>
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
  const triar = !t.feita && semArea(t);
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
          <span className="mono meta">{t.projeto !== null && typeof p.vista === "string" ? p.nomeDoProjeto(t.projeto).toLowerCase() : t.area === null ? "" : p.nomeDaArea(t.area).toLowerCase()}</span>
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
