import { chmodSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { lerCsv, montarSql } from "./carreira-sql.mjs";

const [pasta, plano, saida] = process.argv.slice(2);
if (!pasta || !plano || !saida) {
  console.error("uso: node scripts/importar-carreira.mjs <pasta da carreira> <plano.json> <saida.sql>");
  process.exit(1);
}

function dentroDoGit(caminho) {
  try {
    execFileSync("git", ["-C", dirname(resolve(caminho)), "rev-parse"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}
if (dentroDoGit(saida)) {
  console.error("a saída tem dados pessoais: escolha uma pasta fora de um repositório git");
  process.exit(1);
}

const csv = (nome) => lerCsv(readFileSync(join(pasta, "dados", nome), "utf8"));
const sql = montarSql(JSON.parse(readFileSync(plano, "utf8")), csv("candidaturas.csv").filter((c) => !c.slug.startsWith("anota-")), csv("vagas.csv"));
writeFileSync(saida, `${sql.join("\n")}\n`, { mode: 0o600 });
chmodSync(saida, 0o600);
console.log(`${sql.length} comandos em ${saida}`);
