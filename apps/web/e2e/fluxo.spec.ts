import { expect, test, type Page } from "@playwright/test";

const TOKEN = "token-e2e";
const PESSOAL = "01a283df-9e00-7000-8000-000000000002";

function tarefa(pagina: Page, titulo: string) {
  return pagina.locator(".tarefa", { has: pagina.locator(".titulo-tarefa", { hasText: titulo }) });
}

async function entrar(pagina: Page) {
  await pagina.goto("/");
  await pagina.getByLabel("Token").fill(TOKEN);
  await pagina.keyboard.press("Enter");
  await esperarConsole(pagina);
}

async function esperarConsole(pagina: Page) {
  await expect(pagina.getByLabel("Capturar tarefa")).toBeVisible({ timeout: 15_000 });
  await expect(pagina.locator(".boot")).toHaveCount(0, { timeout: 15_000 });
}

async function capturar(pagina: Page, texto: string) {
  const entrada = pagina.getByLabel("Capturar tarefa");
  await entrada.fill(texto);
  await entrada.press("Enter");
  await expect(entrada).toHaveValue("");
}

async function irPara(pagina: Page, vista: string) {
  await pagina.locator(`.aba[data-vista="${vista}"]`).click();
}

let erros: string[] = [];

test.beforeEach(async ({ page }) => {
  erros = [];
  page.on("pageerror", (erro) => erros.push(erro.message));
  page.on("console", (mensagem) => {
    if (mensagem.type() === "error") erros.push(mensagem.text());
  });
  await entrar(page);
});

test.afterEach(() => {
  expect(erros).toEqual([]);
});

test("token errado é recusado e não entra", async ({ browser }) => {
  const contexto = await browser.newContext();
  const pagina = await contexto.newPage();
  await pagina.goto("/");
  await pagina.getByLabel("Token").fill("errado");
  await pagina.keyboard.press("Enter");
  await expect(pagina.getByRole("alert")).toHaveText("token recusado pelo servidor");
  await expect(pagina.getByLabel("Capturar tarefa")).toHaveCount(0);
  await contexto.close();
});

test("captura → triagem → hoje", async ({ page }) => {
  await page.keyboard.press("n");
  await expect(page.getByLabel("Capturar tarefa")).toBeFocused();

  await capturar(page, "pagar conta amanhã 9h");
  await capturar(page, "ligar para o banco hoje 15h");

  await expect(tarefa(page, "ligar para o banco")).toBeVisible();
  await expect(tarefa(page, "pagar conta")).toHaveCount(0);

  await irPara(page, "inbox");
  const conta = tarefa(page, "pagar conta");
  await expect(conta).toBeVisible();
  await expect(tarefa(page, "ligar para o banco")).toHaveCount(0);

  await conta.locator(`.tri-ar[data-destino="${PESSOAL}"]`).click();
  await expect(tarefa(page, "pagar conta")).toHaveCount(0);

  await irPara(page, `area:${PESSOAL}`);
  await expect(tarefa(page, "pagar conta")).toBeVisible();

  await irPara(page, "hoje");
  const banco = tarefa(page, "ligar para o banco");
  await banco.locator(".caixa").click();
  await expect(banco).toHaveClass(/is-feita/);
  await expect(banco.locator(".caixa")).toHaveAttribute("aria-label", "Reabrir");

  await page.reload();
  await esperarConsole(page);
  await expect(tarefa(page, "ligar para o banco")).toHaveClass(/is-feita/);
  await irPara(page, `area:${PESSOAL}`);
  await expect(tarefa(page, "pagar conta")).toBeVisible();
});

test("com o campo focado após uma captura, n é texto e não atalho", async ({ page }) => {
  await page.keyboard.press("n");
  await page.keyboard.type("primeira captura");
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Capturar tarefa")).toHaveValue("");
  await page.keyboard.press("n");
  await page.keyboard.type("segunda captura");
  await page.keyboard.press("Enter");
  await irPara(page, "inbox");
  await expect(tarefa(page, "primeira captura")).toBeVisible();
  await expect(page.locator(".titulo-tarefa", { hasText: /^nsegunda captura$/ })).toBeVisible();
});

test("capturar dentro de uma área deixa a tarefa na área, sem passar pela inbox (regressão)", async ({ page }) => {
  await irPara(page, `area:${PESSOAL}`);
  await capturar(page, "comprar pilhas");
  await capturar(page, "consulta no dentista sexta 10h");
  await expect(tarefa(page, "comprar pilhas")).toBeVisible();
  await expect(tarefa(page, "consulta no dentista")).toBeVisible();

  await irPara(page, "inbox");
  await expect(tarefa(page, "comprar pilhas")).toHaveCount(0);
  await expect(tarefa(page, "consulta no dentista")).toHaveCount(0);

  await page.reload();
  await esperarConsole(page);
  await irPara(page, `area:${PESSOAL}`);
  await expect(tarefa(page, "comprar pilhas")).toBeVisible();
});

test("o aviso da captura desfaz a captura, também no servidor", async ({ page }) => {
  await capturar(page, "tarefa capturada por engano hoje 15h");
  await expect(tarefa(page, "tarefa capturada por engano")).toBeVisible();
  await page.getByRole("status").getByRole("button", { name: "desfazer" }).click();
  await expect(tarefa(page, "tarefa capturada por engano")).toHaveCount(0);

  await page.reload();
  await esperarConsole(page);
  await expect(tarefa(page, "tarefa capturada por engano")).toHaveCount(0);
});
