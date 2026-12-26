import { uuidv7, type Categoria, type Conta, type Recorrente } from "@anota/shared";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { RecorrenteNova } from "./api";
import { centavosDigitados, comSinal, reais, type ContaVariavel } from "./dinheiroVista";
import { EntradaMoeda, formatar } from "./Moeda";
import { Rola } from "./pecas";

type Tipo = Recorrente["kind"];
type Frequencia = Recorrente["frequency"];

export interface Rascunho {
  account_id: string;
  category_id: string | null;
  kind: Tipo;
  amount_cents: number;
  description: string;
  day: string;
  reimbursable_by: string | null;
}

type CamposDaRegra = Omit<RecorrenteNova, "id" | "start_day" | "end_day" | "active">;

const DIAS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const FREQUENCIAS: [Frequencia, string][] = [["monthly", "mensal"], ["weekly", "semanal"], ["yearly", "anual"]];

export function Dialogo({ titulo, aoFechar, aoEnviar, children }: { titulo: string; aoFechar: () => void; aoEnviar: () => void; children: ReactNode }) {
  const caixa = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = caixa.current;
    if (d === null) return;
    d.showModal();
    d.querySelector<HTMLElement>(".lancar-valor input, [data-foco]")?.focus();
    return () => d.close();
  }, []);
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    aoEnviar();
  };
  return (
    <dialog
      ref={caixa}
      className="lancar console"
      aria-label={titulo}
      onCancel={(e) => {
        e.preventDefault();
        aoFechar();
      }}
      onMouseDown={(e) => e.target === e.currentTarget && aoFechar()}
    >
      <form autoComplete="off" onSubmit={enviar}>
        <p className="faixa">
          <span>{titulo}</span>
          <button type="button" className="esc29" onClick={aoFechar}>
            esc fecha
          </button>
        </p>
        <div className="j-corpo">{children}</div>
      </form>
    </dialog>
  );
}

export function Chips<T extends string | number | null>({ rotulo, opcoes, valor, aoEscolher }: { rotulo: string; opcoes: [T, string][]; valor: T; aoEscolher: (v: T) => void }) {
  return (
    <div className="chips13" role="group" aria-label={rotulo}>
      {opcoes.map(([v, nome]) => (
        <button key={String(v)} type="button" className={v === valor ? "on" : ""} aria-pressed={v === valor} onClick={() => aoEscolher(v)}>
          {nome}
        </button>
      ))}
    </div>
  );
}

export function Devedor({ devedores, valor, aoEscolher }: { devedores: string[]; valor: string | null; aoEscolher: (quem: string) => void }) {
  const [novo, setNovo] = useState("");
  const confirmar = () => {
    if (novo.trim() !== "" && novo.trim() !== valor) aoEscolher(novo.trim());
  };
  const nomes = valor === null || devedores.includes(valor) ? devedores.slice(0, 4) : [valor, ...devedores.slice(0, 3)];
  return (
    <>
      {nomes.map((d) => (
        <button key={d} type="button" className={d === valor ? "on" : ""} aria-pressed={d === valor} onClick={() => d !== valor && aoEscolher(d)}>
          {d}
        </button>
      ))}
      <input
        className="devedor14"
        aria-label="Quem vai devolver"
        placeholder="outra pessoa"
        maxLength={200}
        value={novo}
        onChange={(e) => setNovo(e.target.value)}
        onBlur={confirmar}
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          e.preventDefault();
          e.currentTarget.blur();
        }}
      />
    </>
  );
}

interface LancarProps {
  contas: Conta[];
  categorias: Categoria[];
  devedores?: string[];
  hoje: string;
  contaInicial: string | null;
  recorrente?: Recorrente | null;
  aoFechar: () => void;
  aoLancar?: (r: Rascunho, id: string) => Promise<boolean>;
  aoSalvarRegra?: (campos: CamposDaRegra, id: string) => Promise<boolean>;
  aoExcluir?: () => Promise<boolean>;
}

export function Lancar({ contas, categorias, devedores = [], hoje, contaInicial, recorrente, aoFechar, aoLancar, aoSalvarRegra, aoExcluir }: LancarProps) {
  const regra = aoSalvarRegra !== undefined;
  const [tipo, setTipo] = useState<Tipo>(recorrente?.kind ?? "expense");
  const [conta, setConta] = useState(recorrente?.account_id ?? contaInicial ?? contas[0]?.id ?? "");
  const [categoria, setCategoria] = useState<string | null>(recorrente?.category_id ?? null);
  const [centavos, setCentavos] = useState(recorrente?.amount_cents ?? 0);
  const [descricao, setDescricao] = useState(recorrente?.description ?? "");
  const [dia, setDia] = useState(hoje);
  const [frequencia, setFrequencia] = useState<Frequencia>(recorrente?.frequency ?? "monthly");
  const [diaDoMes, setDiaDoMes] = useState(recorrente?.day_of_month ?? Number(hoje.slice(8, 10)));
  const [diaDaSemana, setDiaDaSemana] = useState(recorrente?.day_of_week ?? 1);
  const [mes, setMes] = useState(recorrente?.month ?? Number(hoje.slice(5, 7)));
  const [devedor, setDevedor] = useState<string | null>(null);
  const [comoTarefa, setComoTarefa] = useState(recorrente?.as_task ?? false);
  const [varia, setVaria] = useState(recorrente?.variable ?? false);
  const [ocupado, setOcupado] = useState(false);
  const [falta, setFalta] = useState(false);
  const [id] = useState(uuidv7);

  const concluir = async (operacao: Promise<boolean> | undefined): Promise<void> => {
    if (operacao === undefined) return;
    setOcupado(true);
    if (await operacao) aoFechar();
    else setOcupado(false);
  };

  const enviar = () => {
    if (ocupado) return;
    if (centavos <= 0) {
      setFalta(true);
      return;
    }
    const campos = {
      account_id: conta,
      category_id: categoria,
      kind: tipo,
      amount_cents: centavos,
      description: descricao.trim() || (categorias.find((c) => c.id === categoria)?.name.toLowerCase() ?? (tipo === "expense" ? "gasto" : "entrada")),
    };
    if (!regra) void concluir(aoLancar?.({ ...campos, day: dia, reimbursable_by: tipo === "expense" ? devedor : null }, id));
    else
      void concluir(
        aoSalvarRegra(
          {
          ...campos,
          frequency: frequencia,
          day_of_month: frequencia === "weekly" ? null : diaDoMes,
          day_of_week: frequencia === "weekly" ? diaDaSemana : null,
          month: frequencia === "yearly" ? mes : null,
          as_task: comoTarefa,
          variable: varia,
          },
          id,
        ),
      );
  };

  const limitar = (texto: string, max: number): number => Math.min(max, Math.max(1, Number(texto.replace(/\D/g, "")) || 1));

  return (
    <Dialogo titulo={regra ? (recorrente ? "editar conta fixa" : "nova conta fixa") : "novo lançamento"} aoFechar={aoFechar} aoEnviar={enviar}>
      <div className="lancar-tipo13">
        <Chips rotulo="Tipo" opcoes={[["expense", "saída"], ["income", "entrada"]]} valor={tipo} aoEscolher={setTipo} />
        <Chips rotulo="Conta" opcoes={contas.map((c): [string, string] => [c.id, c.name])} valor={conta} aoEscolher={setConta} />
      </div>
      <div className={`lancar-valor${falta ? " falta" : ""}`}>
        <span>R$</span>
        <EntradaMoeda
          rotulo="Valor do lançamento"
          aria-invalid={falta}
          value={formatar(centavos)}
          onChange={(e) => {
            setCentavos(centavosDigitados(e.target.value) ?? 0);
            setFalta(false);
          }}
        />
      </div>
      {falta && <p className="mono lancar-falta">digite um valor</p>}
      <input className="lancar-desc" aria-label="Descrição do lançamento" placeholder="o que foi?" maxLength={500} value={descricao} onChange={(e) => setDescricao(e.target.value)} />
      {categorias.length > 0 && (
        <div className="lancar-grupo">
          <Chips rotulo="Categoria" opcoes={[...categorias.map((c): [string | null, string] => [c.id, c.name]), [null, "nenhuma"]]} valor={categoria} aoEscolher={setCategoria} />
        </div>
      )}
      {regra ? (
        <div className="lancar-grupo lancar-regra">
          <Chips rotulo="Frequência" opcoes={FREQUENCIAS} valor={frequencia} aoEscolher={setFrequencia} />
          {frequencia === "weekly" ? (
            <Chips rotulo="Dia da semana" opcoes={DIAS.map((d, i): [number, string] => [i, d])} valor={diaDaSemana} aoEscolher={setDiaDaSemana} />
          ) : (
            <label className="mono">
              dia <input inputMode="numeric" aria-label="Dia do mês" value={diaDoMes} onFocus={(e) => e.currentTarget.select()} onChange={(e) => setDiaDoMes(limitar(e.target.value, 31))} />
            </label>
          )}
          {frequencia === "yearly" && (
            <label className="mono">
              mês <input inputMode="numeric" aria-label="Mês" value={mes} onFocus={(e) => e.currentTarget.select()} onChange={(e) => setMes(limitar(e.target.value, 12))} />
            </label>
          )}
          <Chips rotulo="No dia" opcoes={[[0, "entra sozinha"], [1, "vira tarefa no hoje"]]} valor={comoTarefa ? 1 : 0} aoEscolher={(v) => setComoTarefa(v === 1)} />
          {comoTarefa && <p className="mono tarefa14">a tarefa aparece no hoje no dia do vencimento, e concluir lança o valor</p>}
          <Chips rotulo="Valor" opcoes={[[0, "valor fixo"], [1, "valor varia"]]} valor={varia ? 1 : 0} aoEscolher={(v) => setVaria(v === 1)} />
          {varia && <p className="mono tarefa14">{comoTarefa ? "ao concluir a tarefa, o anota pergunta quanto veio. a estimativa é a média das três últimas" : "entra com o valor estimado. corrija no extrato quando a conta chegar"}</p>}
        </div>
      ) : (
        <div className="lancar-grupo lancar-regra">
          <label className="mono">
            dia <input type="date" aria-label="Dia do lançamento" value={dia} onChange={(e) => /^2\d{3}-/.test(e.target.value) && setDia(e.target.value)} />
          </label>
          {tipo === "expense" && (
            <div className="chips13" role="group" aria-label="Alguém devolve">
              <button type="button" className={devedor === null ? "on" : ""} aria-pressed={devedor === null} onClick={() => setDevedor(null)}>
                ninguém devolve
              </button>
              <Devedor key={devedor} devedores={devedores} valor={devedor} aoEscolher={setDevedor} />
            </div>
          )}
        </div>
      )}
      <div className="lancar-acoes">
        {aoExcluir !== undefined && (
          <button type="button" className="btn claro perigo29" disabled={ocupado} onClick={() => void concluir(aoExcluir())}>
            excluir
          </button>
        )}
        <button type="button" className="btn claro" onClick={aoFechar}>
          cancelar
        </button>
        <button type="submit" className="btn" disabled={ocupado}>
          <Rola>{regra ? "Salvar" : "Lançar"}</Rola>
        </button>
      </div>
    </Dialogo>
  );
}

export function QuantoVeio({ conta, aoResponder }: { conta: ContaVariavel; aoResponder: (centavos: number | null | undefined) => void }) {
  const [centavos, setCentavos] = useState(conta.sugestao);
  const [falta, setFalta] = useState(false);
  return (
    <Dialogo titulo="quanto veio?" aoFechar={() => aoResponder(undefined)} aoEnviar={() => (centavos > 0 ? aoResponder(centavos) : setFalta(true))}>
      <p className="mono ajuste-nota">{`${conta.regra.description} · ${conta.ultimo === null ? `estimativa ${reais(conta.regra.amount_cents)}` : `última ${reais(conta.ultimo.amount_cents)}`}`}</p>
      <div className={`lancar-valor${falta ? " falta" : ""}`}>
        <span>R$</span>
        <EntradaMoeda
          rotulo="Valor da conta"
          aria-invalid={falta}
          value={formatar(centavos)}
          onChange={(e) => {
            setCentavos(centavosDigitados(e.target.value) ?? 0);
            setFalta(false);
          }}
        />
      </div>
      {falta && <p className="mono lancar-falta">digite um valor</p>}
      <div className="lancar-acoes">
        <button type="button" className="btn claro" onClick={() => aoResponder(null)}>
          usar a estimativa
        </button>
        <button type="submit" className="btn">
          <Rola>Concluir</Rola>
        </button>
      </div>
    </Dialogo>
  );
}

export function AjustarSaldo({ contas, saldos, contaInicial, aoFechar, aoGravar }: { contas: Conta[]; saldos: Map<string, number>; contaInicial: string | null; aoFechar: () => void; aoGravar: (conta: string, real: number, id: string) => Promise<boolean> }) {
  const [conta, setConta] = useState(contaInicial ?? contas[0]?.id ?? "");
  const [texto, setTexto] = useState("");
  const [id] = useState(uuidv7);
  const [ocupado, setOcupado] = useState(false);
  const real = centavosDigitados(texto, true);
  const atual = saldos.get(conta) ?? 0;
  const gravar = async () => {
    if (real === null || ocupado) return;
    setOcupado(true);
    if (await aoGravar(conta, real, id)) aoFechar();
    else setOcupado(false);
  };
  return (
    <Dialogo titulo="ajustar saldo" aoFechar={aoFechar} aoEnviar={() => void gravar()}>
      <div className="lancar-tipo13">
        <Chips rotulo="Conta" opcoes={contas.map((c): [string, string] => [c.id, c.name])} valor={conta} aoEscolher={setConta} />
      </div>
      <p className="mono ajuste-nota">{`no anota: ${reais(atual)}`}</p>
      <div className="lancar-valor">
        <span>R$</span>
        <EntradaMoeda
          rotulo="Saldo real"
          inputMode="text"
          placeholder="saldo real do banco"
          value={texto}
          onChange={(e) => {
            const v = centavosDigitados(e.target.value, true);
            setTexto(v === null ? (/^[-−]/.test(e.target.value) ? "-" : "") : `${/^\s*[-−]/.test(e.target.value) ? "-" : ""}${formatar(Math.abs(v))}`);
          }}
        />
      </div>
      <p className="mono ajuste-nota">{real === null ? "o anota grava a diferença como ajuste" : real === atual ? "o saldo já confere" : `ajuste de ${comSinal(real - atual)}`}</p>
      <div className="lancar-acoes">
        <button type="button" className="btn claro" onClick={aoFechar}>
          cancelar
        </button>
        <button type="submit" className="btn" disabled={ocupado || real === null}>
          <Rola>Gravar ajuste</Rola>
        </button>
      </div>
    </Dialogo>
  );
}
