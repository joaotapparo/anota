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
  await expect(page.locator(".boot")).toHaveCount(0, { timeout: 15_000 });
  await expect(page.locator(".t-inicio")).toBeVisible();
});

test.afterEach(() => {
  expect(erros).toEqual([]);
});

test("capturar no início põe a tarefa no plano do dia e concluir pelo plano", async ({ page }) => {
  const entrada = page.getByLabel("Capturar tarefa");
  await entrada.fill("revisar contrato hoje 17h");
  await entrada.press("Enter");
  await expect(entrada).toHaveValue("");
  const linha = page.locator(".p-linha", { hasText: "revisar contrato" });
  await expect(linha).toBeVisible();
  await expect(linha.locator(".p-ic")).toHaveText("17:00");
  await linha.getByRole("button", { name: "Concluir revisar contrato" }).click();
  await expect(linha).toHaveClass(/feita/);
  await expect(aviso(page)).toContainText("tarefa concluída");
});

test("beber água soma no bilhete, aparece no corpo e o desfazer apaga", async ({ page }) => {
  const total = page.locator(".bilhete [data-agua-total]");
  await page.getByRole("button", { name: "Beber 250 ml" }).click();
  await expect(total).toHaveText("0,25");
  await page.getByRole("button", { name: "Beber 250 ml" }).click();
  await expect(total).toHaveText("0,50");
  await desfazer(page).click();
  await expect(total).toHaveText("0,25");

  await page.keyboard.press("3");
  await expect(page.locator(".corpo-agua [data-agua-total]")).toHaveText("0,25");
  await page.getByRole("button", { name: "+500" }).click();
  await expect(page.locator(".corpo-agua [data-agua-total]")).toHaveText("0,75");
  await page.locator(".metas-agua .chip", { hasText: "3,0" }).click();
  await expect(aviso(page)).toContainText("meta de água");
  await expect(page.locator(".gigante-lado")).toContainText("de 3,00");

  await page.reload();
  await expect(page.locator(".boot")).toHaveCount(0, { timeout: 15_000 });
  await expect(page.locator(".corpo-agua [data-agua-total]")).toHaveText("0,75");
  await expect(page.locator(".gole")).toHaveCount(2);
});

test("a navegação vai pelas teclas 1 a 4 e o dinheiro avisa que vem depois", async ({ page }) => {
  await page.keyboard.press("2");
  await expect(page.locator(".t-tarefas")).toBeVisible();
  await expect(page).toHaveURL(/#tarefas$/);
  await page.keyboard.press("4");
  await expect(page.locator(".em-breve")).toContainText("depois do iPhone");
  await page.keyboard.press("1");
  await expect(page.locator(".t-inicio")).toBeVisible();
  await page.locator(".aba-rota[data-rota='corpo']").click();
  await expect(page.locator(".corpo-agua")).toBeVisible();
});

test("abrir uma tarefa do plano leva à ficha em tarefas", async ({ page }) => {
  const entrada = page.getByLabel("Capturar tarefa");
  await entrada.fill("pedir orçamento do pintor hoje 16h");
  await entrada.press("Enter");
  await page.locator(".p-linha", { hasText: "pedir orçamento do pintor" }).locator(".p-tt").click();
  await expect(page.locator(".t-tarefas")).toBeVisible();
  await expect(page.locator(".tarefa.is-sel .titulo-tarefa")).toHaveText("pedir orçamento do pintor");
  await expect(page.locator(".foco-titulo")).toHaveText("pedir orçamento do pintor");
});
