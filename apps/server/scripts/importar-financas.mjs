import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const url = process.env.FINANCAS_DATABASE_URL;
const saida = process.argv[2];
if (!url || !saida) {
  console.error("uso: FINANCAS_DATABASE_URL=postgres://… node scripts/importar-financas.mjs <saida.sql>");
  process.exit(1);
}

function consultar(sql) {
  const texto = execFileSync("psql", [url, "-X", "-A", "-t", "-c", `select coalesce(json_agg(t), '[]') from (${sql}) t`], { encoding: "utf8" });
  return JSON.parse(texto);
}

function msDe(valor) {
  const texto = String(valor);
  const comFuso = /[zZ]|[+-]\d{2}:?\d{2}$/.test(texto) ? texto : `${texto}Z`;
  const ms = Date.parse(comFuso.replace(" ", "T"));
  if (Number.isNaN(ms)) throw new Error(`data inválida: ${texto}`);
  return ms;
}

function idDe(tabela, id, ms) {
  const hash = createHash("sha256").update(`anota-financas:${tabela}:${id}`).digest();
  const bytes = Buffer.alloc(16);
  bytes.writeUIntBE(ms, 0, 6);
  hash.copy(bytes, 6, 0, 10);
  bytes[6] = 0x70 | (bytes[6] & 0x0f);
  bytes[8] = 0x80 | (bytes[8] & 0x3f);
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function centavos(valor) {
  const texto = String(valor);
  const negativo = texto.startsWith("-");
  const [inteiro, fracao = ""] = texto.replace("-", "").split(".");
  const total = Number(inteiro) * 100 + Number((fracao + "00").slice(0, 2));
  return negativo ? -total : total;
}

function iso(ms) {
  return new Date(ms).toISOString();
}

function sqlValor(v) {
  if (v === null || v === undefined) return "NULL";
  if (typeof v === "number") return String(v);
  if (typeof v === "boolean") return v ? "1" : "0";
  return `'${String(v).replaceAll("'", "''")}'`;
}

function insercao(tabela, linha) {
  const colunas = Object.keys(linha);
  return `INSERT INTO ${tabela} (${colunas.join(", ")}) VALUES (${colunas.map((c) => sqlValor(linha[c])).join(", ")}) ON CONFLICT DO NOTHING;`;
}

const agora = iso(Date.now());
const linhas = [];

const contas = {
  normal: { nome: "Conta", sort: 0 },
  vale_alimentacao: { nome: "Vale alimentação", sort: 1 },
};
const primeira = consultar("select min(created_at) as m from transactions")[0]?.m;
const msBase = primeira ? msDe(primeira) : Date.now();
const idConta = {};
for (const [chave, conta] of Object.entries(contas)) {
  idConta[chave] = idDe("accounts", chave, msBase);
  linhas.push(insercao("accounts", { id: idConta[chave], name: conta.nome, sort: conta.sort, archived: 0, created_at: iso(msBase), updated_at: agora, deleted_at: null }));
}

const idCategoria = {};
consultar("select id, name, icon, color_hex, created_at from categories order by id").forEach((c, i) => {
  const ms = msDe(c.created_at);
  idCategoria[c.id] = idDe("categories", c.id, ms);
  linhas.push(insercao("categories", { id: idCategoria[c.id], name: c.name, icon: c.icon, color: c.color_hex, sort: i, created_at: iso(ms), updated_at: agora, deleted_at: null }));
});

const TIPO = { receita: "income", despesa: "expense" };
const FREQUENCIA = { mensal: "monthly", semanal: "weekly", anual: "yearly" };
const idRecorrente = {};
const frequenciaDe = {};
for (const r of consultar("select * from recurring_transactions order by id")) {
  const ms = msDe(r.created_at);
  idRecorrente[r.id] = idDe("recurring_transactions", r.id, ms);
  frequenciaDe[r.id] = FREQUENCIA[r.frequency];
  linhas.push(
    insercao("recurring_transactions", {
      id: idRecorrente[r.id],
      description: r.description,
      amount_cents: centavos(r.amount),
      kind: TIPO[r.type],
      account_id: idConta[r.account],
      category_id: r.category_id === null ? null : idCategoria[r.category_id],
      frequency: FREQUENCIA[r.frequency],
      day_of_month: r.day_of_month,
      day_of_week: r.day_of_week === null ? null : (r.day_of_week + 1) % 7,
      month: r.month,
      start_day: r.start_date,
      end_day: r.end_date,
      active: r.active,
      created_at: iso(ms),
      updated_at: agora,
      deleted_at: null,
    })
  );
}

function periodo(frequencia, dia) {
  if (frequencia === "yearly") return dia.slice(0, 4);
  if (frequencia === "weekly") {
    const ms = Date.parse(`${dia}T00:00:00Z`);
    const recuo = (new Date(ms).getUTCDay() + 6) % 7;
    return new Date(ms - recuo * 86_400_000).toISOString().slice(0, 10);
  }
  return dia.slice(0, 7);
}

for (const t of consultar("select * from transactions order by id")) {
  const ms = msDe(t.created_at);
  const recorrente = t.recurring_transaction_id;
  linhas.push(
    insercao("transactions", {
      id: idDe("transactions", t.id, ms),
      account_id: idConta[t.account],
      category_id: t.category_id === null ? null : idCategoria[t.category_id],
      kind: TIPO[t.type],
      amount_cents: centavos(t.amount),
      description: t.description,
      notes: "",
      day: t.date,
      source: recorrente === null ? (t.source === "banco" ? "bank" : "manual") : "recurring",
      recurring_id: recorrente === null ? null : idRecorrente[recorrente],
      recurring_period: recorrente === null ? null : periodo(frequenciaDe[recorrente], t.date),
      reimbursable_by: t.reimbursable_by,
      reimbursed_on: t.reimbursed_on,
      card_statement: t.card_statement,
      created_at: iso(ms),
      updated_at: agora,
      deleted_at: null,
    })
  );
}

for (const b of consultar("select * from budgets order by id")) {
  const ms = msDe(b.created_at);
  linhas.push(insercao("budgets", { id: idDe("budgets", b.id, ms), category_id: idCategoria[b.category_id], monthly_limit_cents: centavos(b.monthly_limit), created_at: iso(ms), updated_at: agora, deleted_at: null }));
}

for (const a of consultar("select * from balance_adjustments order by id")) {
  const ms = msDe(a.created_at);
  linhas.push(insercao("balance_adjustments", { id: idDe("balance_adjustments", a.id, ms), account_id: idConta[a.account], day: a.date, amount_cents: centavos(a.amount), note: a.note ?? "", created_at: iso(ms), updated_at: agora, deleted_at: null }));
}

writeFileSync(saida, `${linhas.join("\n")}\n`);
console.log(`${linhas.length} linhas em ${saida}`);
