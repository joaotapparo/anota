import { diaLocal, paraIso, somarDias, uuidv7, type Alvo, type EstagioDaVaga, type Fase, type Mundo, type Requisito, type TarefaDeFase, type Vaga } from "@anota/shared";
import { expect, test, type Page } from "@playwright/test";

const TOKEN = "token-e2e";
const HOJE = diaLocal(Date.now(), -180);
const TS = { created_at: paraIso(Date.now() - 60_000), updated_at: paraIso(Date.now() - 60_000), deleted_at: null };
const aviso = (p: Page) => p.getByRole("status");
const desfazer = (p: Page) => aviso(p).getByRole("button", { name: "desfazer" }).click();
const no = (p: Page, nome: string) => p.getByRole("group", { name: "Fases" }).getByRole("button", { name: new RegExp(`^${nome}, `) });
const tarefa = (p: Page, nome: string) => p.locator(".tarefas32").getByRole("button", { name: nome });
const secao = (p: Page, id: string) => p.locator(`[data-dv="${id}"]`).click();
const andamento = (p: Page, nome: string) => p.getByRole("group", { name: "Andamento" }).getByRole("button", { name: nome });

let erros: string[] = [];

test.describe.configure({ mode: "serial" });

test.beforeEach(async ({ page }) => {
  erros = [];
  page.on("pageerror", (e) => erros.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") erros.push(m.text());
  });
});
test.afterEach(() => {
  expect(erros).toEqual([]);
});

async function entrar(page: Page, hash = "#carreira"): Promise<void> {
  await page.goto(`/${hash}`);
  await page.getByLabel("Token").fill(TOKEN);
  await page.keyboard.press("Enter");
  await expect(page.locator(".t-carreira")).toBeVisible({ timeout: 15_000 });
  await expect(page.locator(".boot")).toHaveCount(0, { timeout: 15_000 });
}

function semear() {
  const requisito = (title: string, jobs: number, level: number): Requisito => ({ id: uuidv7(), title, jobs, level, ...TS });
  const requisitos = [requisito("Android", 9, 1), requisito("contêineres", 8, 0), requisito("Python", 12, 2), requisito("nuvem", 10, 1), requisito("código no CI", 7, 0), requisito("inglês", 6, 2)];
  const vaga = (company: string, score: number | null, mais: Partial<Vaga> = {}): Vaga => ({ id: uuidv7(), company, role: "segurança de aplicativos, pleno", score, deadline: null, mode: "remoto", reason: "pede prática com apps; aceita quem vem de infra", url: "https://exemplo.com/vaga", requirement_ids: [], stage: "want", sent_on: null, interviewed_on: null, ...TS, ...mais });
  const mandada = (stage: EstagioDaVaga, dias: number): Partial<Vaga> => ({ stage, sent_on: somarDias(HOJE, -dias), interviewed_on: stage === "interview" ? HOJE : null });
  const id = (i: number) => requisitos[i]!.id;
  const vagas = [
    vaga("Aurora Pay", 8.5, { deadline: somarDias(HOJE, 2), requirement_ids: [id(0), id(2)] }),
    vaga("Norte Frete", 8.1, { deadline: somarDias(HOJE, 20), requirement_ids: [id(2), id(5)] }),
    vaga("Casa Lume", 7.4, { requirement_ids: [id(1), id(3)] }),
    vaga("Banco Ipê", null, { requirement_ids: [id(3), id(4)] }),
    vaga("Vértice", 7.1, mandada("sent", 9)),
    vaga("Mapa Azul", 6.9, mandada("interview", 12)),
  ];
  const [ano = 2027] = HOJE.split("-").map(Number);
  const mundos = [["jan a mar", "mostrar o que existe", somarDias(HOJE, -20)], ["abr a jun", "código", `${ano + 1}-04-01`], ["jul a set", "nuvem", `${ano + 1}-07-01`], ["out a dez", "candidatura forte", `${ano + 1}-10-01`]].map(
    ([name = "", title = "", start_day = ""], sort): Mundo => ({ id: uuidv7(), sort, name, title, start_day, end_day: `${ano + 1}-12-31`, ready_when: "outra pessoa consegue usar a ferramenta", ...TS }),
  );
  const t = (title: string, mais: Partial<TarefaDeFase> = {}): TarefaDeFase => ({ key: title.normalize("NFD").replace(/[^a-zA-Z0-9]+/g, "-").toLowerCase(), title, target: 1, source: "manual", job_id: null, ...mais });
  const daVaga = (v: Vaga) => t(v.company, { source: "job", job_id: v.id });
  const entrevistas = (target: number) => t("entrevistas", { source: "interviews", target });
  const f = (m: number, sort: number, title: string, tasks: TarefaDeFase[], mais: Partial<Fase> = {}): Fase => ({ id: uuidv7(), world_id: mundos[m]!.id, sort, title, due_day: `${ano + 1}-03-31`, tasks, exchange: null, exchange_max: 0, progress: {}, compensated: 0, review: [], reviewed_on: null, done_on: null, ...TS, ...mais });
  const fases = [
    f(0, 0, "currículo novo", [t("escrever")], { progress: { escrever: 1 }, done_on: HOJE }),
    f(0, 1, "primeiras vagas", [daVaga(vagas[0]!), daVaga(vagas[1]!)]),
    f(0, 2, "três estudos", [t("estudos", { target: 3 }), t("pedir revisão")]),
    f(0, 3, "ritmo de candidaturas", [t("semanas com 60 vagas", { source: "weeks", target: 10 })]),
    f(0, 4, "3 entrevistas", [entrevistas(3)], { exchange: "interviews", exchange_max: 3 }),
    ...[1, 2, 3].flatMap((m) => ["laboratório", "ferramenta pública", "relatórios", "escrita", "constância"].map((nome, k) => f(m, k, `${nome} ${m + 1}`, [t("parte um"), t("parte dois"), t("etapas", { target: 4 })], k === 4 ? { exchange: "accepted", exchange_max: 3 } : {}))),
  ];
  const alvo = (kind: Alvo["kind"], title: string, value: number, sort: number): Alvo => ({ id: uuidv7(), kind, title, value, sort, ...TS });
  return { career_worlds: mundos, career_phases: fases, career_jobs: vagas, career_requirements: requisitos, career_goals: [alvo("weekly", "por semana", 60, 0), alvo("interviews", "no ano", 24, 1), alvo("certificate", "ofensiva", 17, 2), alvo("certificate", "de entrada", 12, 3), alvo("certificate", "web", 7, 4)] };
}

test("sem plano, explica de onde vêm os dados", async ({ page }) => {
  await entrar(page);
  await expect(page.getByRole("heading", { name: "Falta importar o plano." })).toBeVisible();
});

test("só conclui a fase com todas as tarefas feitas, e desfaz", async ({ page, request }) => {
  const r = await request.post("/v1/sync", { headers: { Authorization: `Bearer ${TOKEN}` }, data: semear() });
  expect(r.status()).toBe(200);
  await entrar(page);
  const concluir = page.locator(".fase32 .pilula");
  const feitas = page.locator("[data-feitas]");
  await expect(feitas).toHaveAttribute("data-feitas", "1");
  await expect(page.locator(".fase32 h2")).toHaveText("primeiras vagas");

  await no(page, "três estudos").click();
  await expect(concluir).toBeDisabled();
  await expect(concluir).toContainText("Faltam 2 tarefas");
  await tarefa(page, "estudos").click();
  await tarefa(page, "estudos").click();
  await tarefa(page, "estudos").click();
  await expect(tarefa(page, "estudos")).toContainText("3/3");
  await expect(concluir).toContainText("Falta 1 tarefa");
  await tarefa(page, "pedir revisão").click();
  await expect(aviso(page)).toContainText("pedir revisão · feito");
  await concluir.click();
  await expect(feitas).toHaveAttribute("data-feitas", "2");
  await expect(aviso(page)).toContainText("fase feita · três estudos");
  await desfazer(page);
  await expect(feitas).toHaveAttribute("data-feitas", "1");
  await no(page, "três estudos").click();
  await expect(concluir).toBeEnabled();
  await concluir.click();
  await no(page, "três estudos").click();
  await tarefa(page, "pedir revisão").click();
  await expect(feitas).toHaveAttribute("data-feitas", "1");
  await expect(concluir).toBeDisabled();

  await page.reload();
  await expect(page.locator(".boot")).toHaveCount(0, { timeout: 15_000 });
  await no(page, "três estudos").click();
  await expect(tarefa(page, "estudos")).toContainText("3/3");
});

test("fase de outro mundo fica fechada", async ({ page }) => {
  await entrar(page);
  await no(page, "laboratório 2").click();
  await expect(page.locator(".fase32")).toContainText("ou ao terminar jan a mar");
  await expect(tarefa(page, "parte um")).toBeDisabled();
  await expect(page.locator(".fase32 .pilula")).toHaveText(/Fase fechada/);
  await no(page, "porta para abr a jun").click();
  await expect(page.locator(".fase32")).toContainText("faltam 4 fases");
});

test("a vaga marcada no plano é a mesma da tela de vagas", async ({ page }) => {
  await entrar(page);
  await tarefa(page, "Aurora Pay").click();
  await expect(aviso(page)).toContainText("Aurora Pay · mandei");
  await secao(page, "vagas");
  await expect(page).toHaveURL(/#carreira\/vagas$/);
  await expect(page.locator("[data-faltam]")).toHaveAttribute("data-faltam", "59");
  await expect(andamento(page, "mandei")).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Norte Frete: marcar mandei" }).click();
  await expect(page.locator("[data-faltam]")).toHaveAttribute("data-faltam", "58");
  await secao(page, "plano");
  await expect(page.locator(".fase32 .pilula")).toBeEnabled();
  await tarefa(page, "Norte Frete").click();
  await expect(page.locator(".fase32 .pilula")).toBeDisabled();
  await expect(aviso(page)).toContainText("Norte Frete · quero");
});

test("entrevista marcada na vaga conta na fase, e o esforço compensa o que falta", async ({ page }) => {
  await entrar(page);
  await no(page, "3 entrevistas").click();
  await expect(tarefa(page, "entrevistas")).toContainText("1/3");
  await tarefa(page, "entrevistas").click();
  await page.locator(".v32 .nome", { hasText: "Vértice" }).click();
  await andamento(page, "entrevista").click();
  await expect(page.locator("[data-entrevistas]")).toHaveAttribute("data-entrevistas", "2");
  await secao(page, "plano");
  await no(page, "3 entrevistas").click();
  await expect(tarefa(page, "entrevistas")).toContainText("2/3");
  await tarefa(page, "compensar 1").click();
  await expect(aviso(page)).toContainText("compensado · 1 de 3");
  await page.locator(".fase32 .pilula").click();
  await no(page, "3 entrevistas").click();
  await expect(page.locator(".fase32")).toContainText("passou por esforço");
});

test("avança um requisito e desfaz", async ({ page }) => {
  await entrar(page, "#carreira/falta");
  const faltam = page.locator("[data-requisitos]");
  await expect(faltam).toHaveAttribute("data-requisitos", "4");
  await page.getByRole("button", { name: "avancei em nuvem" }).click();
  await expect(faltam).toHaveAttribute("data-requisitos", "3");
  await desfazer(page);
  await expect(faltam).toHaveAttribute("data-requisitos", "4");
  await page.getByRole("button", { name: /^Casa Lume, 25%/ }).click();
  await expect(page.locator(".f32 h2")).toHaveText("Casa Lume");
});

test("a tecla 5 abre, e a busca acha a vaga", async ({ page }) => {
  await entrar(page);
  await page.keyboard.press("1");
  await expect(page.locator(".t-inicio")).toBeVisible();
  await page.keyboard.press("5");
  await expect(page.locator(".t-carreira")).toBeVisible();
  await page.keyboard.press("1");
  await page.keyboard.press("/");
  await page.keyboard.type("lume");
  await page.keyboard.press("Enter");
  await expect(page.locator(".f32 h2")).toHaveText("Casa Lume");
});

test("sem rede, volta atrás e deixa tentar de novo", async ({ page }) => {
  await entrar(page, "#carreira/falta");
  await page.route("**/v1/carreira/**", (rota) => rota.abort());
  await page.getByRole("button", { name: "avancei em contêineres" }).click();
  await expect(aviso(page)).toContainText("não salvou · sem rede");
  await expect(page.locator("section", { hasText: "tenho em parte" }).last()).not.toContainText("contêineres");
  await page.unroute("**/v1/carreira/**");
  await aviso(page).getByRole("button", { name: "tentar de novo" }).click();
  await expect(page.locator(".rot20", { hasText: "contêineres" })).toContainText("em parte");
  erros = erros.filter((e) => !e.includes("net::ERR_FAILED"));
});

test("nada estoura nem se sobrepõe nos tamanhos de tela, no claro e no escuro", async ({ page }) => {
  test.setTimeout(90_000);
  await entrar(page);
  for (const [width, height] of [[1470, 830], [1360, 720], [1200, 760]] as const) {
    await page.setViewportSize({ width, height });
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      for (const s of ["plano", "vagas", "falta"]) {
        await secao(page, s);
        await page.waitForTimeout(350);
        const fora = await page.evaluate(() => {
          const ruins: string[] = [];
          if (document.documentElement.scrollWidth > innerWidth) ruins.push("rolagem lateral");
          for (const el of document.querySelectorAll<HTMLElement>(".t-carreira .col > *, .t-carreira .mapa32 > *, .fase32 > *, .nav25 button, .tema31")) {
            const b = el.getBoundingClientRect();
            if (b.height > 0 && (b.bottom > innerHeight + 1 || b.right > innerWidth + 1)) ruins.push(`fora da tela: ${el.className}`);
          }
          for (const pai of document.querySelectorAll(".t-carreira .col, .t-carreira .mapa32, .barra25")) {
            const filhos = [...pai.children].filter((e) => e.tagName !== "CANVAS" && getComputedStyle(e).position !== "absolute").map((e) => ({ c: `${e.className}`, b: e.getBoundingClientRect() })).filter((x) => x.b.height > 0);
            filhos.forEach((x, i) => {
              const y = filhos[i + 1];
              if (y !== undefined && x.b.bottom > y.b.top + 1) ruins.push(`sobrepõe: ${x.c} e ${y.c}`);
            });
          }
          return ruins;
        });
        if (process.env.ANOTA_FOTOS !== undefined) await page.screenshot({ path: `${process.env.ANOTA_FOTOS}/${s}-${width}-${colorScheme}.png` });
        expect.soft(fora, `${s} ${width}x${height} ${colorScheme}`).toEqual([]);
      }
    }
  }
});
