import { expect, test, type Page } from "@playwright/test";

const TOKEN = "token-e2e";
const aviso = (pagina: Page) => pagina.getByRole("status");
const desfazer = (pagina: Page) => aviso(pagina).getByRole("button", { name: "desfazer" });

let erros: string[] = [];

test.beforeEach(async ({ page }) => {
  erros = [];
  page.on("pageerror", (erro) => erros.push(erro.message));
  page.on("console", (mensagem) => {
    if (mensagem.type() === "error") erros.push(mensagem.text());
  });
  await page.clock.setFixedTime(new Date("2026-12-18T15:00:00-03:00"));
  await page.goto("/");
  await page.getByLabel("Token").fill(TOKEN);
  await page.keyboard.press("Enter");
  await expect(page.locator(".t-inicio")).toBeVisible({ timeout: 15_000 });
  await expect(page.locator(".boot")).toHaveCount(0, { timeout: 15_000 });
});

test.afterEach(() => {
  expect(erros).toEqual([]);
});

test("capturar no início põe a tarefa no plano do dia e concluir pelo plano", async ({ page }) => {
  const entrada = page.getByLabel("Anotar tarefa ou gasto");
  await entrada.fill("revisar contrato hoje 17h");
  await entrada.press("Enter");
  await expect(entrada).toHaveValue("");
  const linha = page.locator(".d-t", { hasText: "revisar contrato" });
  await expect(linha).toBeVisible();
  await expect(linha).toContainText("17:00");
  await linha.getByRole("button", { name: "Concluir revisar contrato" }).click();
  await expect(linha).toHaveClass(/feita/);
  await expect(aviso(page)).toContainText("concluída");
});

test("beber água soma no bilhete, aparece no corpo e o desfazer apaga", async ({ page }) => {
  const total = page.locator("[data-med='água'] b");
  await page.getByRole("button", { name: "beber 250 ml" }).click();
  await expect(total).toHaveText("0,25 l");
  await page.getByRole("button", { name: "beber 250 ml" }).click();
  await expect(total).toHaveText("0,50 l");
  await desfazer(page).click();
  await expect(total).toHaveText("0,25 l");

  await page.keyboard.press("3");
  await expect(page.locator(".corpo-agua [data-agua-total]")).toHaveText("0,25");
  await page.getByRole("button", { name: "beber 500 ml" }).click();
  await expect(page.locator(".corpo-agua [data-agua-total]")).toHaveText("0,75");
  await page.getByRole("button", { name: "mudar a meta" }).click();
  await page.locator(".metas-agua").getByRole("button", { name: "3 l", exact: true }).click();
  await expect(aviso(page)).toContainText("meta de água");
  await expect(page.locator(".corpo-agua .gigante-lado")).toContainText("de 3,00");

  await page.reload();
  await expect(page.locator(".boot")).toHaveCount(0, { timeout: 15_000 });
  await expect(page.locator(".corpo-agua [data-agua-total]")).toHaveText("0,75");
  await expect(page.locator(".gole")).toHaveCount(2);
});

test("a navegação vai pelas teclas 1 a 4", async ({ page }) => {
  await page.keyboard.press("2");
  await expect(page.locator(".t-tarefas")).toBeVisible();
  await expect(page).toHaveURL(/#tarefas$/);
  await page.keyboard.press("4");
  await expect(page.locator(".t-dinheiro")).toBeVisible();
  await page.keyboard.press("1");
  await expect(page.locator(".t-inicio")).toBeVisible();
  await page.locator(".aba-rota[data-rota='corpo']").click();
  await expect(page.locator(".corpo-agua")).toBeVisible();
});

test("abrir uma tarefa do plano leva à ficha em tarefas", async ({ page }) => {
  const entrada = page.getByLabel("Anotar tarefa ou gasto");
  await entrada.fill("pedir orçamento do pintor hoje 16h");
  await entrada.press("Enter");
  await page.locator(".d-t", { hasText: "pedir orçamento do pintor" }).locator(".d-tt").click();
  await expect(page.locator(".t-tarefas")).toBeVisible();
  await expect(page.locator(".tarefa.sel .titulo-tarefa")).toHaveText("pedir orçamento do pintor");
  await expect(page.locator(".ficha-titulo")).toHaveText("pedir orçamento do pintor");
});

test("escolher um dia da semana mostra o dia, e anotar nele marca a data", async ({ page }) => {
  await page.locator("[data-dia='1']").click();
  await expect(page.locator("#dNome")).toContainText("amanhã");
  await page.getByLabel("anotar neste dia").fill("levar o bolo");
  await page.keyboard.press("Enter");
  await expect(page.locator(".d-t", { hasText: "levar o bolo" })).toBeVisible();
  await page.getByRole("button", { name: "voltar para hoje" }).click();
  await expect(page.locator(".d-t", { hasText: "levar o bolo" })).toHaveCount(0);
});
