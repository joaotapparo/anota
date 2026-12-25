import { DIAS_LONGOS, diaSemana, partesLocais, somarDias } from "@anota/shared";
import { useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { litros } from "./aguaVista";
import type { Estado } from "./api";
import type { Rota } from "./Barra";
import { CampoCaptura, type LeitorDeCaptura } from "./Captura";
import type { Estagio } from "./comum";
import type { Secao } from "./Dinheiro";
import { comSinal, emReais, metasPerto, pct, reais, resumoDoMes, rotuloDoDia, type DiaFuturo, type Livre, valorAssinado, vencemAmanha } from "./dinheiroVista";
import type { HabitoVista } from "./habitosVista";
import { candidatas, emMinutos, falta, fracaoDoDia, semanaDoInicio, tarefasDoDia } from "./inicioVista";
import { adn } from "./instrumentos/adn";
import { comVar, Decifra, Marca, Rola, Segs, Tela, useAtual, usePeca, usePor } from "./pecas";
import type { Cronometro, ModoDoPlano } from "./Plano";
import { mesCurto, rotuloDoCronometro } from "./tempoVista";
import { hhmm, MESES, type Dia, type TarefaVista } from "./vista";

interface InicioProps {
  pronta: boolean;
  agora: number;
  agoraMin: number;
  offset: number;
  dia: Dia;
  hoje: string;
  doDia: TarefaVista[];
  vivas: TarefaVista[];
  estado: Estado;
  habitos: HabitoVista[];
  inbox: number;
  agua: { total: number; meta: number };
  dinheiro: { saldo: number; serie: DiaFuturo[]; livre: Livre };
  cronometro: Cronometro | null;
  leitor: LeitorDeCaptura;
  duracao: (id: string) => number;
  estagios: Record<string, Estagio>;
  nomeDaArea: (id: string) => string;
  temSugestao: boolean;
  aoConcluir: (id: string, origem: Element) => void;
  aoAbrir: (id: string) => void;
  aoComecar: (t: TarefaVista) => void;
  aoAgendar: (id: string, dia: string) => void;
  aoMarcarHora: (id: string, hora: string) => void;
  aoAnotarNoDia: (texto: string, dia: string) => Promise<boolean>;
  aoHabito: (id: string, origem: Element) => void;
  aoBeber: (ml: number) => void;
  aoIr: (rota: Rota, secao?: Secao) => void;
  aoInbox: () => void;
  aoLancamento: (id: string) => void;
  aoSemana: () => void;
  aoPlano: (m: ModoDoPlano) => void;
}

export function Inicio(p: InicioProps) {
  const { agoraMin, hoje, offset, doDia, vivas, estado, habitos, dinheiro, agua, cronometro } = p;
  const [diaSel, setDiaSel] = useState(0);
  const [semana, setSemana] = useState(0);
  const [pulo, setPulo] = useState(0);
  const [mira, setMira] = useState<number | null>(null);
  const arrastada = useRef<string | null>(null);
  const diaISO = somarDias(hoje, diaSel);
  const feita = (t: TarefaVista): boolean => t.feita || p.estagios[t.tarefa.id] !== undefined;

  const abertas = candidatas(doDia, agoraMin);
  const emFoco = cronometro === null ? undefined : vivas.find((t) => t.tarefa.id === cronometro.id);
  const heroi = cronometro !== null ? emFoco : abertas[pulo % (abertas.length || 1)];
  const habitosFeitos = habitos.filter((h) => h.feita).length;
  const tarefasFeitas = doDia.filter((t) => t.feita).length;

  const doDiaVisto = useMemo(() => tarefasDoDia(vivas, doDia, diaISO, hoje, offset), [vivas, doDia, diaISO, hoje, offset]);
  const dias = useMemo(
    () => semanaDoInicio({ vivas, doDia, tarefas: estado.tasks, lancamentos: estado.transactions, serie: dinheiro.serie }, hoje, semana, offset),
    [vivas, doDia, estado.tasks, estado.transactions, dinheiro.serie, hoje, semana, offset],
  );

  const acoes = useAtual({ marcar: p.aoMarcarHora, abrir: p.aoAbrir });
  const { caixa, peca } = usePeca((el, sinal) =>
    adn(el, sinal, {
      aoAnotar: (hora) => {
        const campo = document.querySelector<HTMLInputElement>("#bEntrada");
        if (campo === null) return;
        const definir = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
        definir?.call(campo, `${campo.value.replace(/\s*\d{1,2}:\d{2}$/, "").trim()} ${hora}`.trimStart());
        campo.dispatchEvent(new Event("input", { bubbles: true }));
        campo.focus();
        campo.setSelectionRange(0, 0);
      },
      soltando: () => arrastada.current !== null,
    }),
  );
  const trechos = doDiaVisto
    .filter((t) => t.hora !== null && (diaSel !== 0 || !feita(t)))
    .map((t) => {
      const min = emMinutos(t.hora ?? "00:00");
      return { id: t.tarefa.id, f: fracaoDoDia(min), fim: Math.min(1, fracaoDoDia(min + Math.max(40, p.duracao(t.tarefa.id)))), rot: t.hora ?? "", txt: t.titulo };
    });
  const fracao = diaSel === 0 ? Math.max(0, Math.min(1, fracaoDoDia(agoraMin))) : diaSel < 0 ? 1 : null;
  usePor(JSON.stringify([fracao, trechos]), (entrada) =>
    peca.current?.por(
      fracao,
      trechos.map(({ id, ...t }) => ({ ...t, nome: `abrir ${t.txt}`, aoClicar: () => acoes.current.abrir(id) })),
      entrada,
    ),
  );

  const soltar = () => {
    arrastada.current = null;
    setMira(null);
    peca.current?.mira(null);
    document.body.classList.remove("arrastando");
  };

  let numero = hhmm(p.agora, offset);
  let lado: [ReactNode, string] = ["agora", "dia livre"];
  let titulo: ReactNode = "Nada mais para hoje";
  if (cronometro !== null) {
    numero = rotuloDoCronometro(cronometro.fim - p.agora);
    lado = ["contando", cronometro.passo === "" ? "só começar já conta" : cronometro.passo];
    titulo = (
      <button type="button" onClick={() => p.aoAbrir(cronometro.id)}>
        {cronometro.titulo}
      </button>
    );
  } else if (heroi !== undefined) {
    numero = heroi.hora ?? "05:00";
    lado = [
      heroi.hora !== null ? "próxima" : heroi.classe === "atrasada" ? <b className="sinal-t">atrasada</b> : "quando quiser",
      heroi.hora !== null ? falta(heroi.hora, agoraMin) : "só 5 minutos",
    ];
    titulo = (
      <button type="button" onClick={() => p.aoAbrir(heroi.tarefa.id)}>
        {heroi.titulo}
      </button>
    );
  }

  const medidores: { nome: string; f: number; cor: string; valor: string; icone: string; rotulo: string; agir: () => void }[] = [
    { nome: "tarefas", f: tarefasFeitas / (doDia.length || 1), cor: "tinta", valor: `${tarefasFeitas} de ${doDia.length}`, icone: "↗", rotulo: "abrir tarefas", agir: () => p.aoIr("tarefas") },
    { nome: "água", f: agua.total / Math.max(1, agua.meta), cor: "", valor: `${litros(agua.total)} l`, icone: "+", rotulo: "beber 250 ml", agir: () => p.aoBeber(250) },
    { nome: "hábitos", f: habitosFeitos / (habitos.length || 1), cor: "tinta", valor: `${habitosFeitos} de ${habitos.length}`, icone: "↗", rotulo: "abrir hábitos", agir: () => p.aoIr("corpo") },
    ...(estado.accounts.length === 0
      ? []
      : [{ nome: "livre", f: dinheiro.livre.valor / Math.max(1, dinheiro.saldo), cor: dinheiro.livre.valor < 0 ? "alto" : "", valor: reais(dinheiro.livre.valor), icone: "↗", rotulo: "abrir previsão", agir: () => p.aoIr("dinheiro", "previsao") }]),
    { nome: "inbox", f: p.inbox / 12, cor: p.inbox > 9 ? "alto" : "tinta", valor: `${p.inbox} ${p.inbox === 1 ? "nota" : "notas"}`, icone: "↗", rotulo: "organizar inbox", agir: p.aoInbox },
  ];

  const contas = dinheiro.serie.find((d) => d.dia === diaISO)?.itens ?? [];
  const avisos: { id: string; nome: string; nota: string; secao: "gastos" | "previsao" }[] =
    diaSel !== 0
      ? []
      : [
          ...vencemAmanha(estado.recurring_transactions, estado.transactions, hoje).map((r) => ({ id: r.id, nome: r.description, nota: `vence amanhã · ${comSinal(valorAssinado(r))}`, secao: "previsao" as const })),
          ...metasPerto(resumoDoMes(hoje.slice(0, 7), estado.transactions, estado.categories, estado.budgets)).map((g) => ({ id: g.categoria.id, nome: g.categoria.name.toLowerCase(), nota: `${Math.round(pct(g) * 100)}% da meta`, secao: "gastos" as const })),
        ];
  const movimentos = estado.transactions.filter((l) => l.day === diaISO);
  const ordenadas = doDiaVisto.toSorted((a, b) => Number(a.feita) - Number(b.feita) || Number(b.classe === "atrasada") - Number(a.classe === "atrasada") || (a.hora ?? "99").localeCompare(b.hora ?? "99"));
  const faltam = abertas.length + habitos.length - habitosFeitos;
  const nomeDoDia = diaSel === 0 ? (faltam === 0 ? "tudo feito por hoje" : faltam === 1 ? "hoje falta uma coisa" : `hoje são ${faltam} coisas`) : `${diaSel === 1 ? "amanhã, " : ""}${DIAS_LONGOS[diaSemana(diaISO)] ?? ""}, ${Number(diaISO.slice(8))} de ${MESES[Number(diaISO.slice(5, 7)) - 1] ?? ""}`;

  const linhaTarefa = (t: TarefaVista) => {
    const id = t.tarefa.id;
    const atrasada = t.classe === "atrasada" && !t.feita;
    return (
      <div
        key={id}
        className={`d-t${feita(t) ? " feita" : ""}${atrasada ? " atrasada" : ""}`}
        data-id={id}
        draggable={!t.feita}
        onDragStart={(e) => {
          arrastada.current = id;
          e.dataTransfer.setData("text/plain", id);
          document.body.classList.add("arrastando");
        }}
        onDragEnd={soltar}
      >
        <button type="button" className="check" aria-label={`${t.feita ? "reabrir" : "concluir"} ${t.titulo}`} onClick={(e) => p.aoConcluir(id, e.currentTarget)}>
          <Marca />
        </button>
        <button type="button" className="d-tt" onClick={() => p.aoAbrir(id)}>
          <b>{t.titulo}</b>
          <span className="mono">{atrasada ? `atrasada · ${t.atraso ?? ""}` : `${t.hora === null ? "" : `${t.hora} · `}${t.area === null ? "inbox" : p.nomeDaArea(t.area).toLowerCase()}`}</span>
        </button>
      </div>
    );
  };
  const linhaHabito = (h: HabitoVista) => (
    <div key={h.habito.id} className={`d-t${h.feita ? " feita" : ""}`}>
      <button type="button" className="check" aria-label={`${h.feita ? "desmarcar" : "marcar"} ${h.habito.title}`} onClick={(e) => p.aoHabito(h.habito.id, e.currentTarget)}>
        <Marca />
      </button>
      <button type="button" className="d-tt" onClick={() => p.aoIr("corpo")}>
        <b>{h.habito.title}</b>
        <span className="mono">{`hábito · ${h.serie} ${h.serie === 1 ? "dia" : "dias"}`}</span>
      </button>
    </div>
  );
  const linhas = [...ordenadas.filter((t) => !t.feita).map(linhaTarefa), ...(diaSel === 0 ? habitos.filter((h) => !h.feita).map(linhaHabito) : []), ...ordenadas.filter((t) => t.feita).map(linhaTarefa), ...(diaSel === 0 ? habitos.filter((h) => h.feita).map(linhaHabito) : [])];

  const partes = partesLocais(p.agora, offset);
  const primeiro = dias[0];
  const ultimo = dias[6];

  return (
    <Tela rota="inicio" pronta={p.pronta} classe="g20">
      <div className="col">
        <p className="mono kicker cab20" data-entra>
          <span>{`${DIAS_LONGOS[partes.diaSemana] ?? ""} ${hoje.slice(8)}.${hoje.slice(5, 7)} · ${hhmm(p.agora, offset)}`}</span>
          <button type="button" className="link29" data-agora15 disabled={!p.temSugestao && cronometro === null} onClick={() => p.aoPlano("agora")}>
            e agora?
          </button>
        </p>
        <div id="bHeroi" className={cronometro === null ? "" : "correndo"}>
          <div className="gigante-linha">
            <Decifra id="hHora" className="gigante" largura={numero.length}>
              {numero}
            </Decifra>
            <span className="mono gigante-lado">
              <span>{lado[0]}</span>
              <span>{lado[1]}</span>
            </span>
          </div>
          <h2 className="tit20">{titulo}</h2>
        </div>
        <div className="listas20" data-entra>
          <section>
            <header>
              <span className="mono">até agora</span>
              <b id="medTotal">{`${tarefasFeitas + habitosFeitos} de ${doDia.length + habitos.length}`}</b>
            </header>
            <div id="medidores">
              {medidores.map((m) => (
                <div key={m.nome} className="g18 med20" data-med={m.nome}>
                  <button type="button" className="g18-n" onClick={m.agir}>
                    {m.nome}
                  </button>
                  <Segs f={m.f} cor={m.cor} />
                  <b>{m.valor}</b>
                  <button type="button" className="g18-t" aria-label={m.rotulo} title={m.rotulo} onClick={m.agir}>
                    {m.icone}
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
        <div className="agua-acoes" id="bAcoes" data-entra>
          {heroi === undefined ? (
            <button type="button" className="pilula" onClick={() => setDiaSel(1)}>
              <span className="pilula-ic">→</span>
              <Rola>Ver amanhã</Rola>
            </button>
          ) : (
            <>
              <button
                type="button"
                className="pilula"
                data-concluir={heroi.tarefa.id}
                onClick={(e) => {
                  setPulo(0);
                  p.aoConcluir(heroi.tarefa.id, e.currentTarget);
                }}
              >
                <span className="pilula-ic">✓</span>
                <Rola>Concluir</Rola>
                <span className="mono pilula-hora">{heroi.area === null ? "inbox" : p.nomeDaArea(heroi.area).toLowerCase()}</span>
              </button>
              <button type="button" className="circulo" title={cronometro === null ? "começar por 5 minutos" : "parar o cronômetro"} onClick={() => p.aoComecar(heroi)}>
                <span>{cronometro === null ? "5 min" : "parar"}</span>
              </button>
              {abertas.length > 1 && cronometro === null && (
                <button type="button" className="circulo" aria-label="mostrar outra tarefa" title="outra" onClick={() => setPulo(pulo + 1)}>
                  <span>↻</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      <div
        className="peca20"
        data-entra
        onDragOver={(e) => {
          if (arrastada.current === null) return;
          e.preventDefault();
          peca.current?.mira(e.clientY);
        }}
        onDragLeave={() => peca.current?.mira(null)}
        onDrop={(e) => {
          const id = arrastada.current;
          if (id === null) return;
          e.preventDefault();
          const hora = peca.current?.horaEm(e.clientY);
          soltar();
          if (hora !== undefined) p.aoMarcarHora(id, hora);
        }}
      >
        <div className="peca20-cv" id="diaPeca" ref={caixa}>
          <canvas role="img" aria-label="o seu dia, das 6h às 22h" />
          <div className="rots20" />
        </div>
      </div>

      <div className="col">
        <p className="mono kicker cab20" data-entra>
          <span id="bMes">
            {semana === 0 ? "esta semana · " : semana === 1 ? "semana que vem · " : ""}
            {primeiro !== undefined && ultimo !== undefined && `${primeiro.numero}${primeiro.dia.slice(0, 7) === ultimo.dia.slice(0, 7) ? "" : ` ${mesCurto(primeiro.dia)}`} a ${ultimo.numero} ${mesCurto(ultimo.dia)}`}
          </span>
          <span className="cal-nav">
            <button type="button" aria-label="semana anterior" onClick={() => setSemana(semana - 1)}>
              ←
            </button>
            <button type="button" aria-label="próxima semana" onClick={() => setSemana(semana + 1)}>
              →
            </button>
          </span>
        </p>
        <div className="sem21" id="bCal" data-entra>
          {dias.map((d) => (
            <button
              key={d.dia}
              type="button"
              className={`sem-d${d.off === diaSel ? " vista" : ""}${d.off < 0 ? " passado" : ""}${d.off === 0 ? " hoje" : ""}${mira === d.off ? " solta" : ""}`}
              data-dia={d.off}
              aria-pressed={d.off === diaSel}
              aria-label={`${d.nome} ${d.numero}, ${d.abertas} ${d.abertas === 1 ? "aberta" : "abertas"}${d.dinheiro === 0 ? "" : `, ${d.dinheiro > 0 ? "entra" : "sai"} ${reais(Math.abs(d.dinheiro))}`}`}
              onClick={() => setDiaSel(d.off)}
              onDragOver={(e) => {
                if (arrastada.current === null || d.off < 0) return;
                e.preventDefault();
                setMira(d.off);
              }}
              onDragLeave={() => setMira(null)}
              onDrop={(e) => {
                const id = arrastada.current;
                if (id === null || d.off < 0) return;
                e.preventDefault();
                soltar();
                p.aoAgendar(id, d.dia);
              }}
            >
              <span className="mono">{d.off === 0 ? "hoje" : d.nome.slice(0, 3)}</span>
              <b>{d.numero}</b>
              <span className="pilha21">
                {Array.from({ length: 7 }, (_, j) => (
                  <i key={j} style={comVar({ "--k": j })} {...(d.pilha[j] === undefined ? {} : { className: d.pilha[j] })} />
                ))}
              </span>
              <span className={`mono val${d.dinheiro > 0 ? " entra" : ""}`}>{d.dinheiro === 0 ? "" : `${d.dinheiro > 0 ? "+" : "−"}${emReais(Math.abs(d.dinheiro))}`}</span>
            </button>
          ))}
        </div>
        <div className="dia-cab" data-entra>
          <em id="dNome">{nomeDoDia}</em>
          <span className="mono" id="dPe">
            {diaSel === 0 ? (
              <>
                <button type="button" onClick={() => p.aoPlano("dia")}>
                  seu dia
                </button>
                <button type="button" aria-label="fechar o dia" onClick={() => p.aoPlano("fechar")}>
                  fechar
                </button>
                <button type="button" aria-label="sua semana" onClick={p.aoSemana}>
                  semana
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setDiaSel(0);
                  setSemana(0);
                }}
              >
                voltar para hoje
              </button>
            )}
          </span>
        </div>
        <div className="rolo" id="dLista" data-entra>
          {linhas}
          {avisos.length > 0 && <p className="mono d-rot">de olho</p>}
          {avisos.map((a) => (
            <button key={a.id} type="button" className="d-g" data-aviso={a.nome} onClick={() => p.aoIr("dinheiro", a.secao)}>
              <span>{a.nome}</span>
              <span className="mono vermelho">{a.nota}</span>
            </button>
          ))}
          {contas.length > 0 && <p className="mono d-rot">contas</p>}
          {contas.map((c) => (
            <button key={`${c.recorrente.id}|${c.periodo}`} type="button" className="d-g" onClick={() => p.aoIr("dinheiro", "previsao")}>
              <span>{c.recorrente.description}</span>
              <span className={`mono${c.recorrente.kind === "income" ? " verde" : ""}`}>{comSinal(valorAssinado(c.recorrente))}</span>
            </button>
          ))}
          {movimentos.length > 0 && <p className="mono d-rot">gastou e recebeu</p>}
          {movimentos.map((l) => (
            <button key={l.id} type="button" className="d-g" onClick={() => p.aoLancamento(l.id)}>
              <span>{l.description}</span>
              <span className={`mono${l.kind === "income" ? " verde" : ""}`}>{comSinal(valorAssinado(l))}</span>
            </button>
          ))}
          {linhas.length + avisos.length + contas.length + movimentos.length === 0 && <p className="d-vazio">Dia livre.</p>}
        </div>
        {diaSel !== 0 && <NoDia chave={diaISO} rotulo={diaSel < 0 ? "anotar para hoje" : `anotar em ${rotuloDoDia(diaISO, hoje)}`} aoAnotar={(texto) => p.aoAnotarNoDia(texto, diaISO)} />}
        <CampoCaptura leitor={p.leitor} />
      </div>
    </Tela>
  );
}

function NoDia({ chave, rotulo, aoAnotar }: { chave: string; rotulo: string; aoAnotar: (texto: string) => Promise<boolean> }) {
  const [texto, setTexto] = useState("");
  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (texto.trim() !== "" && (await aoAnotar(texto))) setTexto("");
  };
  return (
    <form key={chave} id="dForma" className="linha-campo" autoComplete="off" onSubmit={(e) => void enviar(e)}>
      <input id="dNovo" aria-label="anotar neste dia" placeholder={rotulo} value={texto} onChange={(e) => setTexto(e.target.value)} />
      <button type="submit" aria-label="anotar no dia">
        +
      </button>
    </form>
  );
}

