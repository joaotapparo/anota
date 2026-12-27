import { combina, type Tarefa } from "@anota/shared";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Estado } from "./api";
import { abertasDeCompra } from "./Compras";
import { NOMES_DO_ESTAGIO } from "./carreiraVista";
import { comSinal, rotuloDoDia, valorAssinado } from "./dinheiroVista";

export type Achado = { tipo: "tarefa" | "habito" | "lancamento" | "compra" | "vaga"; id: string; titulo: string; nota: string; valor?: string };

const LIMITE = 8;
const NOMES: Record<Achado["tipo"], string> = { tarefa: "tarefa", habito: "hábito", lancamento: "dinheiro", compra: "compra", vaga: "vaga" };

export function buscar(estado: Estado, busca: string, hoje: string, rotuloDaTarefa: (t: Tarefa) => string): Achado[] {
  if (busca.trim() === "") return [];
  const nomes = new Map(estado.categories.map((c) => [c.id, c.name]));
  const tarefas = estado.tasks
    .filter((t) => combina(`${t.title} ${t.notes}`, busca))
    .toSorted((a, b) => Number(a.status === "done") - Number(b.status === "done") || (b.completed_at ?? b.due_at ?? b.created_at).localeCompare(a.completed_at ?? a.due_at ?? a.created_at));
  const lancamentos = estado.transactions
    .filter((l) => combina(`${l.description} ${l.notes} ${nomes.get(l.category_id ?? "") ?? ""} ${l.reimbursable_by ?? ""}`, busca))
    .toSorted((a, b) => b.day.localeCompare(a.day) || b.created_at.localeCompare(a.created_at));
  return [
    ...tarefas.slice(0, LIMITE).map((t): Achado => ({ tipo: "tarefa", id: t.id, titulo: t.title, nota: rotuloDaTarefa(t) })),
    ...estado.habits.filter((h) => !h.archived && combina(`${h.title} ${h.notes}`, busca)).slice(0, LIMITE).map((h): Achado => ({ tipo: "habito", id: h.id, titulo: h.title, nota: h.notes === "" ? "abrir" : h.notes.slice(0, 40) })),
    ...abertasDeCompra(estado.shopping_items).filter((i) => combina(i.title, busca)).slice(0, LIMITE).map((i): Achado => ({ tipo: "compra", id: i.id, titulo: i.title, nota: i.quantity || "na lista" })),
    ...estado.career_jobs.filter((v) => combina(`${v.company} ${v.role}`, busca)).slice(0, LIMITE).map((v): Achado => ({ tipo: "vaga", id: v.id, titulo: `${v.company} · ${v.role}`, nota: NOMES_DO_ESTAGIO[v.stage] })),
    ...lancamentos.slice(0, LIMITE).map((l): Achado => ({ tipo: "lancamento", id: l.id, titulo: l.description, nota: `${(nomes.get(l.category_id ?? "") ?? "sem categoria").toLowerCase()} · ${rotuloDoDia(l.day, hoje)}${l.day.slice(0, 4) === hoje.slice(0, 4) ? "" : ` ${l.day.slice(0, 4)}`}`, valor: comSinal(valorAssinado(l)) })),
  ];
}

interface BuscaProps {
  estado: Estado;
  hoje: string;
  rotuloDaTarefa: (t: Tarefa) => string;
  aoFechar: () => void;
  aoAbrir: (a: Achado) => void;
}

export function Busca({ estado, hoje, rotuloDaTarefa, aoFechar, aoAbrir }: BuscaProps) {
  const [texto, setTexto] = useState("");
  const [cursor, setCursor] = useState(0);
  const caixa = useRef<HTMLDialogElement>(null);
  const achados = useMemo(() => buscar(estado, texto, hoje, rotuloDaTarefa), [estado, texto, hoje, rotuloDaTarefa]);
  const atual = Math.min(cursor, Math.max(0, achados.length - 1));

  useEffect(() => {
    const d = caixa.current;
    if (d === null) return;
    d.showModal();
    return () => d.close();
  }, []);
  useEffect(() => {
    void caixa.current?.querySelector(".achado14.on")?.scrollIntoView({ block: "nearest" });
  }, [atual, achados]);

  return (
    <dialog
      ref={caixa}
      className="captura console busca18"
      aria-label="buscar"
      onCancel={(e) => {
        e.preventDefault();
        aoFechar();
      }}
      onMouseDown={(e) => e.target === e.currentTarget && aoFechar()}
    >
      <form
        autoComplete="off"
        onSubmit={(e) => {
          e.preventDefault();
          const a = achados[atual];
          if (a !== undefined) aoAbrir(a);
        }}
      >
        <div className="captura-linha">
          <span className="mono captura-rot">busca ›</span>
        <input
          id="buscaQ"
          aria-label="Buscar"
          placeholder="tarefa, gasto, hábito ou item da lista"
          autoFocus
          spellCheck={false}
          value={texto}
          onChange={(e) => {
            setTexto(e.target.value);
            setCursor(0);
          }}
          onKeyDown={(e) => {
            if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
            e.preventDefault();
            setCursor(Math.max(0, Math.min(achados.length - 1, atual + (e.key === "ArrowDown" ? 1 : -1))));
          }}
        />
          <button type="button" className="esc29" onClick={aoFechar}>
            <kbd>esc</kbd>
          </button>
        </div>
        <div id="buscaLista">
          {achados.length === 0 && <p className="mono filtro13">{texto.trim() === "" ? "tarefa, gasto, hábito ou item da lista" : "nada com esse nome"}</p>}
          {achados.map((a, i) => (
            <button key={`${a.tipo}${a.id}`} type="button" className={`achado14${i === atual ? " on" : ""}`} data-achado={a.tipo} onPointerMove={() => setCursor(i)} onClick={() => aoAbrir(a)}>
              <span className="mono">{NOMES[a.tipo]}</span>
              <b>{a.titulo}</b>
              <span className="mono">{a.valor === undefined ? a.nota : `${a.nota} · ${a.valor}`}</span>
            </button>
          ))}
        </div>
      </form>
    </dialog>
  );
}
