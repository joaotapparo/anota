import { doIso, eAgora, FIM_DO_DIA, folga, localParaMs, MS_DIA, paraIso, partesLocais, planejar, preverMes, uuidv7, type Contexto, type DetalhePut, type PlanoDoDia, type TarefaPatch } from "@anota/shared";
import { useState } from "react";
import type { Estado } from "./api";
import type { Aviso } from "./comum";
import { Chips, Dialogo } from "./DinheiroForm";
import { reais, saldoDaConta } from "./dinheiroVista";
import { adiada, avancar, horaCurta, livre, minutosESegundos, montarTodas, motivos, type TarefaDoPlano } from "./planoVista";

export interface Cronometro {
  id: string;
  titulo: string;
  passo: string;
  total: number;
  fim: number;
}

export type ModoDoPlano = "agora" | "dia" | "fechar";
export type CamposDoDia = Pick<PlanoDoDia, "task_ids" | "accepted_at" | "closed_at">;

export interface AcoesDoPlano {
  detalhar: (t: TarefaDoPlano, novo: DetalhePut, sinal?: string, texto?: string) => Promise<boolean>;
  mudar: (t: TarefaDoPlano, patch: TarefaPatch, texto: string) => Promise<boolean>;
  concluir: (t: TarefaDoPlano, texto: string, compra?: { id: string; title: string; quantity: string }) => Promise<boolean>;
  excluir: (t: TarefaDoPlano, texto: string) => Promise<boolean>;
  guardarDia: (campos: CamposDoDia, texto: string) => Promise<boolean>;
}

interface PlanoProps {
  estado: Estado;
  modo: ModoDoPlano;
  agora: number;
  offset: number;
  hoje: string;
  aviso: Aviso | null;
  cronometro: Cronometro | null;
  acoes: AcoesDoPlano;
  aoModo: (m: ModoDoPlano) => void;
  aoCronometro: (c: Cronometro | null) => void;
  aoFechar: () => void;
}

type Saida = { id: string; tipo: "saida" | "quebrar" | "decidir" };

export function contextoDe(agora: number, offset: number): Contexto {
  const p = partesLocais(agora, offset);
  return { agora: p.hora * 60 + p.minuto, util: p.diaSemana >= 1 && p.diaSemana <= 5, eventos: [] };
}

export function sugestaoDe(estado: Estado, agora: number, offset: number, hoje: string): TarefaDoPlano | null {
  const todas = montarTodas(estado, agora, offset);
  const c = contextoDe(agora, offset);
  const itens = todas.map((t) => t.item);
  const guardado = estado.day_plans.find((d) => d.day === hoje && d.accepted_at !== null);
  const id = eAgora(itens, c, guardado?.task_ids ?? planejar(itens, c).map((e) => e.id));
  return todas.find((t) => t.tarefa.id === id) ?? null;
}

export function Plano({ estado, modo, agora, offset, hoje, aviso, cronometro, acoes, aoModo, aoCronometro, aoFechar }: PlanoProps) {
  const [saida, setSaida] = useState<Saida | null>(null);
  const [fora, setFora] = useState<string[]>([]);
  const [minutos, setMinutos] = useState<number | null>(null);
  const [passo, setPasso] = useState("");
  const [valor, setValor] = useState(200);
  const [destinos, setDestinos] = useState<Record<string, "amanha" | "tirar">>({});
  const [ocupado, setOcupado] = useState(false);

  const todas = montarTodas(estado, agora, offset);
  const achar = (id: string | null): TarefaDoPlano | null => todas.find((t) => t.tarefa.id === id) ?? null;
  const c = contextoDe(agora, offset);
  const livreAgora = folga(c);
  const partes = partesLocais(agora, offset);
  const inicio = localParaMs({ ano: partes.ano, mes: partes.mes, dia: partes.dia }, offset);
  const guardado = estado.day_plans.find((d) => d.day === hoje);
  const aceito = guardado !== undefined && guardado.accepted_at !== null;
  const candidatas = todas.map((t) => t.item).filter((i) => !fora.includes(i.id));
  const encaixes = planejar(aceito ? todas.map((t) => t.item).filter((i) => guardado.task_ids.includes(i.id)) : candidatas, c);
  const feitasHoje = estado.tasks.filter((t) => t.status === "done" && t.completed_at !== null && (doIso(t.completed_at) ?? 0) >= inicio);
  const ids = aceito ? guardado.task_ids.filter((id) => achar(id) !== null || feitasHoje.some((t) => t.id === id)) : encaixes.map((e) => e.id);
  const sugestao = sugestaoDe(estado, agora, offset, hoje);
  const emFoco = achar(saida?.id ?? null);
  const fimDoDia = c.agora >= FIM_DO_DIA;
  const campos: CamposDoDia = { task_ids: ids, accepted_at: guardado?.accepted_at ?? null, closed_at: guardado?.closed_at ?? null };
  const resta = cronometro === null ? 0 : Math.max(0, Math.ceil((cronometro.fim - agora) / 1000));

  const fazer = (operacao: () => Promise<boolean>, depois?: () => void) => {
    if (ocupado) return;
    setOcupado(true);
    void operacao()
      .then((ok) => {
        if (ok) depois?.();
      })
      .finally(() => setOcupado(false));
  };
  const voltar = () => setSaida(null);

  const naoAgora = (t: TarefaDoPlano) => {
    const novo = adiada(t.detalhe, hoje, agora, 180);
    fazer(
      () => acoes.detalhar(t, novo, "→", novo.postponed >= 3 ? `adiada ${novo.postponed} vezes` : "fica para depois"),
      () => {
        setMinutos(null);
        if (novo.postponed >= 3) setSaida({ id: t.tarefa.id, tipo: "saida" });
      },
    );
  };

  const terminar = (tudo: boolean) => {
    const t = achar(cronometro?.id ?? null);
    aoCronometro(null);
    if (t === null) return;
    const d = t.detalhe;
    if (tudo || (d.steps.length === 0 && d.kind !== "session" && d.next_step === "")) fazer(() => acoes.concluir(t, "tarefa concluída"));
    else if (d.steps.length > 0) andar(t);
    else if (d.kind === "session") fazer(() => acoes.detalhar(t, { ...livre(d), sessions: d.sessions + 1, hidden_until: paraIso(inicio + MS_DIA) }, "✓", "sessão feita · conta"));
    else fazer(() => acoes.detalhar(t, { ...livre(d), next_step: "", minutes: null, hidden_until: paraIso(agora + 3_600_000) }, "✓", "pedaço feito"));
  };

  const andar = (t: TarefaDoPlano) => {
    const { detalhe, acabou } = avancar(t.detalhe, agora);
    if (!acabou) fazer(() => acoes.detalhar(t, detalhe, "✓", detalhe.wait_until === null ? "passo feito" : "passo feito · agora é esperar"));
    else fazer(() => acoes.concluir(t, "rotina feita"));
  };

  const trocar = (id: string) => {
    const novas = [...fora, id];
    const sobra = todas.some((t) => !novas.includes(t.item.id) && !ids.includes(t.item.id) && !t.item.escondida);
    const fim = sobra ? novas : [id];
    setFora(fim);
    if (!aceito) return;
    const feitas = ids.filter((x) => feitasHoje.some((t) => t.id === x));
    const outras = planejar(todas.map((t) => t.item).filter((i) => !fim.includes(i.id)), c).map((e) => e.id);
    fazer(() => acoes.guardarDia({ ...campos, task_ids: [...feitas, ...outras].slice(0, 3) }, "trocada"));
  };

  const sobras = todas.filter((t) => ((aceito && ids.includes(t.tarefa.id)) || t.item.atraso !== null) && (t.detalhe.hidden_until === null || (doIso(t.detalhe.hidden_until) ?? 0) < inicio + MS_DIA));
  const fecharDia = () =>
    fazer(async () => {
      for (const t of sobras) {
        const tirar = destinos[t.tarefa.id] === "tirar";
        if (tirar && t.tarefa.recurrence !== null) continue;
        const ok = tirar ? await acoes.excluir(t, "saiu da lista") : (await acoes.detalhar(t, adiada(t.detalhe, hoje, agora))) && (await acoes.mudar(t, { due_at: paraIso(inicio + MS_DIA), pinned: false }, "adiada para amanhã"));
        if (!ok) return false;
      }
      return acoes.guardarDia({ ...campos, closed_at: paraIso(agora) }, "dia fechado");
    });

  const titulo = saida !== null ? "uma saída" : modo === "agora" ? "e agora?" : modo === "dia" ? "seu dia" : "fechar o dia";
  function verCorrendo(k: Cronometro) {
    const t = achar(k.id);
    const parte = t !== null && (t.detalhe.kind === "session" || t.detalhe.steps.length > 0 || t.detalhe.next_step !== "");
    return (
      <div className="plano15">
        <h3 className="pl29-tit">{k.titulo}</h3>
        <p className="pl29-passo plano15-passo">{resta === 0 ? "O tempo acabou. Terminou ou quer mais 5 minutos?" : k.passo === "" ? "Só isto, até o tempo acabar." : k.passo}</p>
        <b className="plano15-tempo" data-tempo>
          {minutosESegundos(resta)}
        </b>
        <div className="plano15-barra">
          <i style={{ width: `${(resta / k.total) * 100}%` }} />
        </div>
        <div className="lancar-acoes">
          <button type="button" className="btn" onClick={() => terminar(false)}>
            {t?.detalhe.kind === "session" ? "terminei a sessão" : parte ? "terminei este passo" : "terminei"}
          </button>
        </div>
        <div className="lancar-acoes">
          <button type="button" className="btn claro" onClick={() => aoCronometro({ ...k, fim: Math.max(agora, k.fim) + 300_000, total: Math.max(k.total, resta + 300) })}>
            +5 min
          </button>
          {parte && (
            <button type="button" className="btn claro" onClick={() => terminar(true)}>
              concluir tudo
            </button>
          )}
          <button type="button" className="btn claro" onClick={() => aoCronometro(null)}>
            parar
          </button>
        </div>
      </div>
    );
  }

  function verAgora(t: TarefaDoPlano | null) {
    const esperando = todas.find((x) => x.esperaAte !== null);
    if (t === null) {
      return (
        <div className="plano15">
          <h3 className="pl29-tit">{fimDoDia ? "Por hoje chega." : "Nada que caiba agora."}</h3>
          <p className="j-txt plano15-porque">{fimDoDia ? "Feche o dia e vá descansar." : "Aproveite a folga. A próxima aparece depois."}</p>
          {esperando !== undefined && verEspera(esperando)}
        </div>
      );
    }
    const escolhido = minutos ?? (t.item.minutes <= 10 ? 10 : t.item.minutes <= 25 ? 25 : 45);
    const decidir = t.detalhe.kind === "decide";
    return (
      <div className="plano15">
        <p className="mono plano15-olho">{`${horaCurta(c.agora)} · livre até ${horaCurta(livreAgora.ate)}`}</p>
        <h3 className="pl29-tit" data-sugestao>{t.tarefa.title}</h3>
        {t.chamada !== "" && <p className="pl29-passo plano15-passo">{t.chamada}</p>}
        <p className="j-txt plano15-porque">{`${motivos(t).join(". ")}.`}</p>
        {!decidir && <Chips rotulo="Duração" opcoes={[[10, "10 min"], [25, "25 min"], [45, "45 min"]]} valor={escolhido} aoEscolher={setMinutos} />}
        <div className="lancar-acoes">
          <button
            type="button"
            className="btn"
            onClick={() => (decidir ? setSaida({ id: t.tarefa.id, tipo: "decidir" }) : aoCronometro({ id: t.tarefa.id, titulo: t.tarefa.title, passo: t.chamada, total: escolhido * 60, fim: agora + escolhido * 60_000 }))}
          >
            {decidir ? "decidir agora" : "começar"}
          </button>
        </div>
        <div className="lancar-acoes">
          <button type="button" className="btn claro" disabled={ocupado} onClick={() => naoAgora(t)}>
            não agora
          </button>
          {t.detalhe.steps.length === 0 ? (
            <button
              type="button"
              className="btn claro"
              onClick={() => {
                setPasso(t.detalhe.next_step);
                setSaida({ id: t.tarefa.id, tipo: "quebrar" });
              }}
            >
              quebrar
            </button>
          ) : (
            <button type="button" className="btn claro" disabled={ocupado} onClick={() => andar(t)}>
              já fiz este passo
            </button>
          )}
        </div>
        {esperando !== undefined && verEspera(esperando)}
      </div>
    );
  }

  function verEspera(t: TarefaDoPlano) {
    return (
      <div className="plano15-espera">
        <span>{`${t.tarefa.title}: ${t.passo?.title.toLowerCase() ?? "esperando"}, mais ${Math.ceil(((t.esperaAte ?? agora) - agora) / 60_000)} min`}</span>
        <button type="button" onClick={() => fazer(() => acoes.detalhar(t, { ...t.detalhe, wait_until: paraIso(agora) }, "✓", "a espera acabou"))}>
          já acabou
        </button>
      </div>
    );
  }

  function verDia() {
    const abertas = ids.flatMap((id) => achar(id) ?? []);
    return (
      <div className="plano15">
        <p className="j-txt plano15-porque">
          {ids.length === 0 ? (fimDoDia ? "Por hoje chega. Amanhã tem outro plano." : "Nada para encaixar agora.") : abertas.length === 0 ? "Plano cumprido." : `${abertas.length === 1 ? "Uma coisa" : `${abertas.length} coisas`}, ${abertas.reduce((s, t) => s + t.item.minutes, 0)} min no total. O resto espera.`}
        </p>
        <ol className="pl29-lista plano15-lista">
          {ids.map((id) => {
            const t = achar(id);
            const em = encaixes.find((e) => e.id === id)?.em;
            return (
              <li key={id} className={t === null ? "feita" : ""}>
                <span className="mono">{t === null ? "✓" : em === undefined ? "–" : horaCurta(em)}</span>
                <div>
                  <b>{t?.tarefa.title ?? feitasHoje.find((x) => x.id === id)?.title}</b>
                  {t !== null && <small>{`${motivos(t).slice(0, 2).join(". ")}.`}</small>}
                </div>
                {t !== null && (
                  <button type="button" className="p-bt" disabled={ocupado} aria-label={`Trocar ${t.tarefa.title}`} onClick={() => trocar(id)}>
                    trocar
                  </button>
                )}
              </li>
            );
          })}
        </ol>
        <p className="mono pl29-nota">sua agenda só entra na conta no iPhone</p>
        <div className="lancar-acoes">
          <button type="button" className="btn" disabled={ocupado || aceito || abertas.length === 0} onClick={() => fazer(() => acoes.guardarDia({ ...campos, accepted_at: paraIso(agora) }, "plano aceito"))}>
            {aceito ? "plano aceito" : "aceitar o plano"}
          </button>
        </div>
      </div>
    );
  }

  function verFechar() {
    if (guardado !== undefined && guardado.closed_at !== null) {
      return (
        <div className="plano15">
          <h3 className="pl29-tit">Dia fechado. Boa noite.</h3>
        </div>
      );
    }
    return (
      <div className="plano15">
        <p className="j-txt plano15-porque">{`${feitasHoje.length} ${feitasHoje.length === 1 ? "feita" : "feitas"}. ${sobras.length === 0 ? "Não sobrou nada." : "Decida o que fazer com o que sobrou."}`}</p>
        <ol className="pl29-lista plano15-lista">
          {sobras.map((t) => (
            <li key={t.tarefa.id} className="sobra">
              <b>{t.tarefa.title}</b>
              <Chips
                rotulo={`Destino de ${t.tarefa.title}`}
                opcoes={[["amanha", "amanhã"], ["tirar", t.tarefa.recurrence === null ? "tirar da lista" : "deixar"]]}
                valor={destinos[t.tarefa.id] ?? "amanha"}
                aoEscolher={(v) => setDestinos({ ...destinos, [t.tarefa.id]: v })}
              />
            </li>
          ))}
        </ol>
        <div className="lancar-acoes">
          <button type="button" className="btn" disabled={ocupado} onClick={fecharDia}>
            fechar o dia
          </button>
        </div>
      </div>
    );
  }

  function verSaidas(t: TarefaDoPlano) {
    if (saida?.tipo === "quebrar") return verQuebrar(t);
    if (saida?.tipo === "decidir") return verDecidir(t);
    const cedo = agora < inicio + 1050 * 60_000;
    const opcoes: [string, string, () => void][] = [
      ["Fazer só um pedaço", "Um passo de 10 minutos", () => setSaida({ id: t.tarefa.id, tipo: "quebrar" })],
      [
        "Marcar um horário",
        `${cedo ? "Hoje" : "Amanhã"}, 18h, e o iPhone avisa na hora`,
        () => fazer(async () => (await acoes.detalhar(t, livre(t.detalhe))) && (await acoes.mudar(t, { due_at: paraIso(inicio + (cedo ? 0 : MS_DIA) + 1080 * 60_000), pinned: false }, `${cedo ? "hoje" : "amanhã"}, 18h`)), voltar),
      ],
      ["Transformar em decisão", "Sim, não ou rever em um dia certo", () => fazer(() => acoes.detalhar(t, { ...livre(t.detalhe), kind: "decide", minutes: 5 }, "✓", "virou decisão"), () => setSaida({ id: t.tarefa.id, tipo: "decidir" }))],
      ["Desistir dela", "Sai da lista, sem culpa", () => fazer(() => acoes.excluir(t, "saiu da lista"), voltar)],
    ];
    return (
      <div className="plano15">
        <h3 className="pl29-tit">{t.tarefa.title}</h3>
        <p className="j-txt plano15-porque">{`Adiada ${t.detalhe.postponed} vezes. Adiar de novo não vai resolver. O que faz mais sentido?`}</p>
        <div className="pl29-saidas">
          {opcoes.map(([nome, texto, acao]) => (
            <button key={nome} type="button" className="plano15-opcao" disabled={ocupado} onClick={acao}>
              <b>{nome}</b>
              <span className="mono">{texto}</span>
              <i>→</i>
            </button>
          ))}
        </div>
      </div>
    );
  }

  function verQuebrar(t: TarefaDoPlano) {
    return (
      <div className="plano15">
        <h3 className="pl29-tit">Qual é o primeiro passo de 10 minutos?</h3>
        <p className="j-txt plano15-porque">{t.tarefa.title}</p>
        <input className="lancar-desc" autoFocus aria-label="Primeiro passo" maxLength={500} placeholder="abrir o arquivo e ler" value={passo} onChange={(e) => setPasso(e.target.value)} />
        <div className="lancar-acoes">
          <button type="submit" className="btn" disabled={ocupado || passo.trim() === ""}>
            usar este passo
          </button>
          <button type="button" className="btn claro" onClick={voltar}>
            voltar
          </button>
        </div>
      </div>
    );
  }

  function verDecidir(t: TarefaDoPlano) {
    const compra = /^comprar\b/i.test(t.tarefa.title);
    const nome = t.tarefa.title.replace(/^comprar\s+(?:(?:um|uma|uns|umas|o|a|os|as)\s+)?/i, "");
    const saldo = estado.accounts.reduce((s, x) => s + saldoDaConta(x.id, estado.transactions, estado.balance_adjustments), 0);
    const previsto = preverMes(saldo, estado.recurring_transactions, estado.transactions, hoje).saldo;
    const depois = previsto - valor * 100;
    const cinco = localParaMs({ ano: partes.ano, mes: partes.mes + (partes.dia < 5 ? 0 : 1), dia: 5 }, offset);
    return (
      <div className="plano15">
        <h3 className="pl29-tit">{t.tarefa.title}</h3>
        <p className="j-txt plano15-porque">Isto não é tarefa, é uma decisão. Escolha uma e tire da cabeça.</p>
        {compra && (
          <>
            <div className="plano15-valor">
              <button type="button" aria-label="Menos 50 reais" onClick={() => setValor(Math.max(50, valor - 50))}>
                −
              </button>
              <b>{`R$ ${valor}`}</b>
              <button type="button" aria-label="Mais 50 reais" onClick={() => setValor(valor + 50)}>
                +
              </button>
            </div>
            {estado.accounts.length > 0 && <p className="j-txt plano15-porque">{depois >= 0 ? `Cabe no mês. Pela previsão sobram ${reais(previsto)}; comprando, ${reais(depois)}.` : `Não cabe: passa ${reais(-depois)} do saldo previsto para o fim do mês.`}</p>}
          </>
        )}
        <div className="lancar-acoes">
          <button
            type="button"
            className="btn"
            disabled={ocupado}
            onClick={() =>
              compra
                ? fazer(() => acoes.concluir(t, `na lista · até R$ ${valor}`, { id: uuidv7(), title: nome === "" ? t.tarefa.title : nome, quantity: `até R$ ${valor}` }), voltar)
                : fazer(() => acoes.detalhar(t, { ...livre(t.detalhe), kind: "do", minutes: null }, "✓", "decidido: fazer"), voltar)
            }
          >
            {compra ? `comprar até R$ ${valor}` : "sim, vou fazer"}
          </button>
        </div>
        <div className="lancar-acoes">
          <button type="button" className="btn claro" disabled={ocupado} onClick={() => fazer(() => acoes.excluir(t, compra ? "decidido: não comprar" : "decidido: não fazer"), voltar)}>
            {compra ? "não comprar" : "não fazer"}
          </button>
          <button type="button" className="btn claro" disabled={ocupado} onClick={() => fazer(async () => (await acoes.detalhar(t, livre(t.detalhe))) && (await acoes.mudar(t, { due_at: paraIso(cinco), pinned: false }, "volta no dia 5")), voltar)}>
            rever dia 5
          </button>
        </div>
      </div>
    );
  }

  let corpo;
  if (saida !== null && emFoco !== null) corpo = verSaidas(emFoco);
  else if (modo === "dia") corpo = verDia();
  else if (modo === "fechar") corpo = verFechar();
  else if (cronometro !== null) corpo = verCorrendo(cronometro);
  else corpo = verAgora(sugestao);

  const enviar = () => {
    if (saida?.tipo === "quebrar" && emFoco !== null && passo.trim() !== "") fazer(() => acoes.detalhar(emFoco, { ...livre(emFoco.detalhe), next_step: passo.trim(), minutes: 10 }, "✓", "virou 10 minutos"), voltar);
  };

  return (
    <Dialogo titulo={titulo} aoFechar={aoFechar} aoEnviar={enviar}>
      {saida === null && (
        <Chips
          rotulo="Plano"
          opcoes={[["agora", "e agora?"], ["dia", "seu dia"], ["fechar", "fechar o dia"]]}
          valor={modo}
          aoEscolher={(m) => {
            setSaida(null);
            aoModo(m);
          }}
        />
      )}
      {corpo}
      {aviso !== null && (
        <p className="plano15-aviso mono" aria-live="polite">
          <span>{`${aviso.sinal} ${aviso.texto}`}</span>
          {aviso.desfazer !== undefined && (
            <button type="button" onClick={aviso.desfazer}>
              {aviso.acao ?? "desfazer"}
            </button>
          )}
        </p>
      )}
    </Dialogo>
  );
}
