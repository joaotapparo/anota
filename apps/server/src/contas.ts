import { diaLocal, doIso, localParaMs, paraIso, somarDias, uuidv7, vencimentosEntre, VALOR_ESTIMADO, type Recorrente, type Tarefa } from "@anota/shared";
import { LANCAMENTOS, RECORRENTES, acertarEstimativas, linhaFinanceira, objetoFinanceiro } from "./financas";
import { COLUNAS_TAREFA, linhaDeTarefa, type LinhaGenerica } from "./registros";

export const ANTECEDENCIA_DIAS = 5;

const COLUNAS_DA_TAREFA = COLUNAS_TAREFA.split(", ");

function reaisDe(centavos: number): string {
  const inteiro = String(Math.floor(centavos / 100)).replace(/\B(?=(\d{3})+$)/g, ".");
  return `R$ ${inteiro},${String(centavos % 100).padStart(2, "0")}`;
}

export async function gerarContas(db: D1Database, hoje: string, tz: number): Promise<number> {
  const { results } = await db
    .prepare(`SELECT ${RECORRENTES.colunas.join(", ")} FROM recurring_transactions WHERE deleted_at IS NULL AND active = 1 AND as_task = 1`)
    .all<LinhaGenerica>();
  if (results.length === 0) return 0;
  const agora = paraIso(Date.now());
  const ate = somarDias(hoje, ANTECEDENCIA_DIAS);
  let criadas = 0;
  for (const linha of results) {
    const regra = objetoFinanceiro(RECORRENTES, linha) as unknown as Recorrente;
    const inicio = regra.frequency === "weekly" ? somarDias(hoje, -6) : `${hoje.slice(0, 7)}-01`;
    for (const p of vencimentosEntre(regra, inicio, ate)) {
      const lancado = await db.prepare("SELECT id FROM transactions WHERE recurring_id = ? AND recurring_period = ?").bind(regra.id, p.periodo).first();
      if (lancado !== null) continue;
      const id = uuidv7();
      const [ano = 0, mes = 1, dia = 1] = p.vencimento.split("-").map(Number);
      const tarefa: Tarefa = {
        id,
        title: `${regra.kind === "expense" ? "Pagar" : "Receber"} ${regra.description}`.slice(0, 500),
        notes: regra.variable ? `cerca de ${reaisDe(regra.amount_cents)} · ao concluir, diga quanto veio.` : `${reaisDe(regra.amount_cents)} · ao concluir, entra no Dinheiro.`,
        area_id: null,
        project_id: null,
        inbox: false,
        pinned: false,
        due_at: paraIso(localParaMs({ ano, mes, dia }, tz)),
        recurrence: null,
        series_id: null,
        series_idx: null,
        status: "open",
        completed_at: null,
        created_at: agora,
        updated_at: agora,
        deleted_at: null,
      };
      const linhaTarefa: LinhaGenerica = { ...linhaDeTarefa(tarefa) };
      const [, resultado] = await db.batch([
        db.prepare("INSERT INTO bill_tasks (task_id, recurring_id, period, transaction_id) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING").bind(id, regra.id, p.periodo, uuidv7()),
        db
          .prepare(`INSERT INTO tasks (${COLUNAS_TAREFA}) SELECT ${COLUNAS_DA_TAREFA.map(() => "?").join(", ")} WHERE EXISTS (SELECT 1 FROM bill_tasks WHERE task_id = ?)`)
          .bind(...COLUNAS_DA_TAREFA.map((c) => linhaTarefa[c] ?? null), id),
      ]);
      criadas += resultado !== undefined && resultado.meta.changes > 0 ? 1 : 0;
    }
  }
  await ligarVariaveis(db, agora);
  return criadas;
}

async function ligarVariaveis(db: D1Database, agora: string): Promise<void> {
  await db
    .prepare(
      `INSERT INTO task_details (id, bill_id, created_at, updated_at)
       SELECT b.task_id, b.recurring_id, ?1, ?1 FROM bill_tasks b
       JOIN recurring_transactions r ON r.id = b.recurring_id JOIN tasks t ON t.id = b.task_id LEFT JOIN task_details d ON d.id = b.task_id
       WHERE r.variable = 1 AND r.deleted_at IS NULL AND t.status = 'open' AND t.deleted_at IS NULL AND (d.id IS NULL OR d.bill_id IS NULL)
       ON CONFLICT (id) DO UPDATE SET bill_id = excluded.bill_id, updated_at = MAX(excluded.updated_at, updated_at)`
    )
    .bind(agora)
    .run();
}

interface Pendencia {
  task_id: string;
  recurring_id: string;
  period: string;
  transaction_id: string;
  launched: number;
  paid_cents: number | null;
  completed_at: string | null;
}

export async function acertarContas(db: D1Database, tz: number): Promise<void> {
  const { results } = await db
    .prepare(
      `SELECT b.task_id, b.recurring_id, b.period, b.transaction_id, b.launched, t.completed_at, d.paid_cents
       FROM bill_tasks b JOIN tasks t ON t.id = b.task_id LEFT JOIN task_details d ON d.id = b.task_id AND d.deleted_at IS NULL
       WHERE b.launched != (CASE WHEN t.status = 'done' AND t.deleted_at IS NULL THEN 1 ELSE 0 END)
         AND NOT (b.launched = 1 AND t.status = 'done')`
    )
    .all<Pendencia>();
  const agora = paraIso(Date.now());
  for (const p of results) {
    if (p.launched === 1) {
      await db.batch([
        db.prepare("UPDATE transactions SET deleted_at = ?1, updated_at = MAX(?1, updated_at) WHERE id = ?2 AND deleted_at IS NULL").bind(agora, p.transaction_id),
        db.prepare("UPDATE bill_tasks SET launched = 0 WHERE task_id = ?").bind(p.task_id),
      ]);
      continue;
    }
    const linha = await db.prepare(`SELECT ${RECORRENTES.colunas.join(", ")} FROM recurring_transactions WHERE id = ?`).bind(p.recurring_id).first<LinhaGenerica>();
    if (linha === null) continue;
    const regra = objetoFinanceiro(RECORRENTES, linha) as unknown as Recorrente;
    const lancamento = linhaFinanceira(LANCAMENTOS, {
      id: p.transaction_id,
      account_id: regra.account_id,
      category_id: regra.category_id,
      kind: regra.kind,
      amount_cents: p.paid_cents ?? regra.amount_cents,
      description: regra.description,
      notes: regra.variable && p.paid_cents === null ? VALOR_ESTIMADO : "",
      day: diaLocal((p.completed_at === null ? null : doIso(p.completed_at)) ?? Date.now(), tz),
      source: "recurring",
      recurring_id: p.recurring_id,
      recurring_period: p.period,
      reimbursable_by: null,
      reimbursed_on: null,
      card_statement: null,
      created_at: agora,
      updated_at: agora,
      deleted_at: null,
    });
    await db.batch([
      db
        .prepare(
          `INSERT INTO transactions (${LANCAMENTOS.colunas.join(", ")}) VALUES (${LANCAMENTOS.colunas.map(() => "?").join(", ")})
           ON CONFLICT (id) DO UPDATE SET deleted_at = NULL, day = excluded.day${p.paid_cents === null ? "" : ", amount_cents = excluded.amount_cents, notes = excluded.notes"}, updated_at = MAX(excluded.updated_at, updated_at)
           ON CONFLICT (recurring_id, recurring_period) DO NOTHING`
        )
        .bind(...LANCAMENTOS.colunas.map((c) => lancamento[c] ?? null)),
      db.prepare("UPDATE bill_tasks SET launched = 1 WHERE task_id = ?").bind(p.task_id),
    ]);
  }
  if (results.length > 0) await acertarEstimativas(db);
}
