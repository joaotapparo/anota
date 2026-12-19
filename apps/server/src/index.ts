import { rotasAreas } from "./areas";
import { autenticar } from "./auth";
import { rotasHabitos } from "./habitos";
import { falha, type Env } from "./http";
import { rotasMeta } from "./meta";
import { rotasProjetos } from "./projetos";
import { rotasRegistroMetas, rotasRegistros } from "./rotasRegistros";
import { rotasSync } from "./sync";
import { rotasTarefas } from "./tarefas";
import { Hono } from "hono";

const app = new Hono<Env>();

app.use("*", autenticar);
app.route("/v1/meta", rotasMeta);
app.route("/v1/tasks", rotasTarefas);
app.route("/v1/areas", rotasAreas);
app.route("/v1/projects", rotasProjetos);
app.route("/v1/sync", rotasSync);
app.route("/v1/habits", rotasHabitos);
app.route("/v1/registros", rotasRegistros);
app.route("/v1/registro-metas", rotasRegistroMetas);
app.notFound((c) => falha(c, 404, "nao_encontrado"));
app.onError((erro, c) => {
  console.error(erro.message);
  return falha(c, 500, "erro_interno");
});

export default app;
