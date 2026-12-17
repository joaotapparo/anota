import { rotasAreas } from "./areas";
import { autenticar } from "./auth";
import { falha, type Env } from "./http";
import { rotasMeta } from "./meta";
import { rotasProjetos } from "./projetos";
import { rotasSync } from "./sync";
import { rotasTarefas } from "./tarefas";
import { Hono } from "hono";

const app = new Hono<Env>();

app.get("/", (c) => c.text("anota"));
app.use("*", autenticar);
app.route("/v1/meta", rotasMeta);
app.route("/v1/tasks", rotasTarefas);
app.route("/v1/areas", rotasAreas);
app.route("/v1/projects", rotasProjetos);
app.route("/v1/sync", rotasSync);
app.notFound((c) => falha(c, 404, "nao_encontrado"));
app.onError((erro, c) => {
  console.error(erro.message);
  return falha(c, 500, "erro_interno");
});

export default app;
