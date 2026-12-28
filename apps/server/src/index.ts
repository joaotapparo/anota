import { rotasAlexa } from "./alexa";
import { rotasAreas } from "./areas";
import { CRON_DA_BUSCA, passoDaBusca } from "./busca";
import { autenticar } from "./auth";
import { rotasCarreira } from "./carreira";
import { rotasCompras } from "./compras";
import { gerarContas } from "./contas";
import { gerarRecorrentes, rotasFinancas } from "./financas";
import { rotasHabitos } from "./habitos";
import { falha, type Env } from "./http";
import { rotasMeta } from "./meta";
import { rotasPlano } from "./plano";
import { rotasProjetos } from "./projetos";
import { rotasRegistroMetas, rotasRegistros } from "./rotasRegistros";
import { rotasSync } from "./sync";
import { rotasTarefas } from "./tarefas";
import { diaLocal } from "@anota/shared";
import { Hono } from "hono";

const app = new Hono<Env>();

app.route("/v1/alexa", rotasAlexa);
app.use("*", autenticar);
app.route("/v1/meta", rotasMeta);
app.route("/v1/tasks", rotasTarefas);
app.route("/v1/areas", rotasAreas);
app.route("/v1/projects", rotasProjetos);
app.route("/v1/sync", rotasSync);
app.route("/v1/habits", rotasHabitos);
app.route("/v1/registros", rotasRegistros);
app.route("/v1/registro-metas", rotasRegistroMetas);
app.route("/v1/financas", rotasFinancas);
app.route("/v1/compras", rotasCompras);
app.route("/v1/plano", rotasPlano);
app.route("/v1/carreira", rotasCarreira);
app.notFound((c) => falha(c, 404, "nao_encontrado"));
app.onError((erro, c) => {
  console.error(erro.message);
  return falha(c, 500, "erro_interno");
});

export default {
  fetch: app.fetch,
  async scheduled(evento: ScheduledController, env: Cloudflare.Env): Promise<void> {
    if (evento.cron === CRON_DA_BUSCA) {
      await passoDaBusca(env.DB, fetch, Date.now());
      return;
    }
    const hoje = diaLocal(Date.now(), -180);
    await gerarRecorrentes(env.DB, hoje);
    await gerarContas(env.DB, hoje, -180);
  },
} satisfies ExportedHandler<Cloudflare.Env>;

export { app };
