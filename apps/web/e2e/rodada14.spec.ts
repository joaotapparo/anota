import { expect, test, type Page } from "@playwright/test";

const TOKEN = "token-e2e";
const FOTOS = process.env.ANOTA_FOTOS;
const aviso = (pagina: Page) => pagina.getByRole("status");
const desfazer = (pagina: Page) => aviso(pagina).getByRole("button", { name: "desfazer" });
const secao = (pagina: Page, id: string) => pagina.locator(`[data-dv="${id}"]`);
const saldo = async (pagina: Page): Promise<number> => Number(await pagina.locator("[data-saldo]").getAttribute("data-saldo"));
const foto = async (pagina: Page, nome: string): Promise<void> => {
  if (FOTOS === undefined) return;
  await pagina.waitForTimeout(500);
  await pagina.screenshot({ path: `${FOTOS}/${nome}.png` });
};

let erros: string[] = [];

test.describe.configure({ mode: "serial" });

test.beforeEach(async ({ page }) => {
  erros = [];
  page.on("pageerror", (erro) => erros.push(erro.message));
  page.on("console", (mensagem) => {
    if (mensagem.type() === "error") erros.push(mensagem.text());
  });
  await page.goto("/#dinheiro");
  await page.getByLabel("Token").fill(TOKEN);
  await page.keyboard.press("Enter");
  await expect(page.locator(".t-dinheiro")).toBeVisible({ timeout: 15_000 });
  await expect(page.locator(".boot")).toHaveCount(0, { timeout: 15_000 });
});

test.afterEach(() => {
  expect(erros).toEqual([]);
});

test("um gasto que alguém devolve aparece em a receber, e receber volta ao saldo", async ({ page }) => {
  const antes = await saldo(page);
  await page.keyboard.press("l");
  const caixa = page.getByRole("dialog", { name: "novo lançamento" });
  await caixa.getByLabel("Valor do lançamento").pressSequentially("3000");
  await caixa.getByLabel("Descrição do lançamento").fill("jantar dividido");
  await caixa.getByLabel("Quem vai devolver").fill("Fulana");
  await caixa.getByLabel("Quem vai devolver").press("Enter");
  await expect(caixa.getByRole("button", { name: "Fulana" })).toHaveAttribute("aria-pressed", "true");
  await foto(page, "lancar");
  await caixa.getByRole("button", { name: "Lançar" }).click();
  await expect(caixa).toHaveCount(0);
  await expect.poll(() => saldo(page)).toBe(antes - 3000);

  await secao(page, "receber").click();
  await foto(page, "receber");
  await page.getByRole("button", { name: "Recebi jantar dividido" }).click();
  await expect(page.locator(".receber14")).toHaveCount(0);
  await desfazer(page).click();
  await expect(page.locator(".receber14")).toHaveCount(1);

  await page.locator(".receber14 .rec18-n").click();
  await page.locator(".ficha13").getByRole("button", { name: "recebi hoje" }).click();
  await expect(page.locator(".receber14-nota")).toContainText("devolvido por Fulana");
  await expect.poll(() => saldo(page)).toBe(antes);
  await foto(page, "ficha");
});

test("a conta que vira tarefa aparece no hoje, e concluir lança o gasto", async ({ page }) => {
  const antes = await saldo(page);
  await secao(page, "fixas").click();
  await page.getByRole("button", { name: "Nova conta fixa" }).click();
  const caixa = page.getByRole("dialog", { name: "nova conta fixa" });
  await caixa.getByLabel("Valor do lançamento").pressSequentially("8000");
  await caixa.getByLabel("Descrição do lançamento").fill("conta de teste");
  await caixa.getByRole("button", { name: "vira tarefa no hoje" }).click();
  await foto(page, "recorrente");
  await caixa.getByRole("button", { name: "Salvar" }).click();
  await expect(caixa).toHaveCount(0);
  await secao(page, "extrato").click();
  expect(await saldo(page)).toBe(antes);

  await secao(page, "previsao").click();
  await expect(page.locator("[data-previsao]")).toHaveAttribute("data-previsao", String(antes - 8000));
  await expect(page.locator(".previsto14").first()).toContainText("conta de teste");
  await foto(page, "analise");

  await page.keyboard.press("2");
  const tarefa = page.locator(".tarefa", { hasText: "Pagar conta de teste" });
  await tarefa.locator(".check").click();
  await expect(aviso(page)).toContainText("concluída");
  await page.keyboard.press("4");
  await secao(page, "extrato").click();
  await expect.poll(() => saldo(page)).toBe(antes - 8000);
  await expect(page.locator(".lanc", { hasText: "conta de teste" })).toHaveCount(1);
});

test("a conta que varia pergunta quanto veio, e a estimativa acompanha", async ({ page }) => {
  const antes = await saldo(page);
  await secao(page, "fixas").click();
  await page.getByRole("button", { name: "Nova conta fixa" }).click();
  const caixa = page.getByRole("dialog", { name: "nova conta fixa" });
  await caixa.getByLabel("Valor do lançamento").pressSequentially("10000");
  await caixa.getByLabel("Descrição do lançamento").fill("energia de teste");
  await caixa.getByRole("button", { name: "vira tarefa no hoje" }).click();
  await caixa.getByRole("button", { name: "valor varia" }).click();
  await foto(page, "varia-form");
  await caixa.getByRole("button", { name: "Salvar" }).click();
  await expect(caixa).toHaveCount(0);
  const linha = page.locator(".rec13", { hasText: "energia de teste" });
  await expect(linha).toContainText("tarefa · varia");
  await expect(linha).toContainText("~−R$ 100,00");

  await page.keyboard.press("2");
  const tarefa = page.locator(".tarefa", { hasText: "Pagar energia de teste" });
  await tarefa.locator(".check").click();
  const pergunta = page.getByRole("dialog", { name: "quanto veio?" });
  await expect(pergunta).toContainText("estimativa R$ 100,00");
  await foto(page, "varia-pergunta");
  await page.keyboard.press("Escape");
  await expect(pergunta).toHaveCount(0);
  await expect(tarefa).toHaveCount(1);
  await tarefa.locator(".check").click();
  await expect(pergunta.getByLabel("Valor da conta")).toHaveValue("100,00");
  await pergunta.getByLabel("Valor da conta").fill("112,91");
  await pergunta.getByRole("button", { name: "Concluir" }).click();
  await expect(aviso(page)).toContainText("concluída");

  await page.keyboard.press("4");
  await secao(page, "extrato").click();
  await expect.poll(() => saldo(page)).toBe(antes - 11291);
  await secao(page, "fixas").click();
  await expect(linha).toContainText("~−R$ 112,91");
});

test("a lista de compras anota vários, fecha lançando o total e o desfazer volta tudo", async ({ page }) => {
  const antes = await saldo(page);
  await page.keyboard.press("2");
  await page.locator("[data-vista='compras']").click();
  await page.getByLabel("Novo item da lista").fill("leite, 2 kg de arroz, café");
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-compra]")).toHaveCount(3);
  await expect(page.locator("[data-compra]", { hasText: "arroz" })).toContainText("2 kg");
  await page.locator("[data-compra]", { hasText: "leite" }).locator(".check").click();
  await page.locator("[data-compra]", { hasText: "arroz" }).locator(".com29-n").click();
  await foto(page, "compras");
  await page.getByRole("button", { name: /Fechar compra.*2 itens/ }).click();
  const caixa = page.getByRole("dialog", { name: "fechar compra" });
  await expect(caixa).toContainText("1 item continua na lista");
  await expect(caixa.getByRole("button", { name: "mercado" })).toHaveAttribute("aria-pressed", "true");
  await caixa.getByLabel("Total da compra").pressSequentially("5550");
  await foto(page, "fechar");
  await caixa.getByRole("button", { name: "Fechar e lançar" }).click();
  await expect(page.locator("[data-compra]")).toHaveCount(1);
  await desfazer(page).click();
  await expect(page.locator("[data-compra]")).toHaveCount(3);
  await page.keyboard.press("4");
  await secao(page, "extrato").click();
  await expect.poll(() => saldo(page)).toBe(antes);
});

test("a busca acha tarefa, gasto e item, e abre cada um no lugar", async ({ page }) => {
  await page.keyboard.press("/");
  const busca = page.getByRole("dialog", { name: "buscar" });
  await busca.getByLabel("Buscar").fill("conta teste");
  await expect(busca.locator("[data-achado='tarefa']")).toHaveCount(1);
  await expect(busca.locator("[data-achado='lancamento']")).toHaveCount(1);
  await foto(page, "busca");
  await busca.locator("[data-achado='lancamento']").click();
  await expect(busca).toHaveCount(0);
  await expect(page.locator(".ficha13").getByLabel("Descrição")).toHaveValue("conta de teste");

  await page.keyboard.press("/");
  await busca.getByLabel("Buscar").fill("CAFE");
  await page.keyboard.press("Enter");
  await expect(page.locator(".com29-tela")).toBeVisible();

  await page.keyboard.press("/");
  await busca.getByLabel("Buscar").fill("não existe isso");
  await expect(busca).toContainText("nada com esse nome");
  await page.keyboard.press("Escape");
  await expect(busca).toHaveCount(0);
});

test("o resumo da semana abre pelo início e soma o que foi feito", async ({ page }) => {
  await page.keyboard.press("1");
  await page.getByRole("button", { name: "sua semana" }).click();
  const semana = page.getByRole("dialog", { name: "sua semana" });
  await expect(semana.locator("[data-semana='tarefas feitas'] b")).not.toHaveText("0");
  await expect(semana.locator("[data-semana='gastos'] b")).toContainText("R$");
  await foto(page, "semana");
  await page.keyboard.press("Escape");
  await expect(semana).toHaveCount(0);
  await foto(page, "inicio");
});
