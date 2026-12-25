import { expect, test, type Page } from "@playwright/test";

const TOKEN = "token-e2e";

const azulejo = (pagina: Page, titulo: string) => pagina.locator("#tiles .tile", { hasText: titulo });
const linha = (pagina: Page, titulo: string) => pagina.locator(`[data-habito="${titulo}"]`);
const aviso = (pagina: Page) => pagina.getByRole("status");
const desfazer = (pagina: Page) => aviso(pagina).getByRole("button", { name: "desfazer" });

async function criar(pagina: Page, titulo: string, opcoes: string[] = []) {
  await pagina.getByRole("button", { name: "novo hábito" }).click();
  const janela = pagina.getByRole("dialog", { name: "novo hábito" });
  await janela.getByLabel("nome do hábito").fill(titulo);
  for (const o of opcoes) await janela.getByRole("button", { name: o, exact: true }).click();
  await janela.getByRole("button", { name: "Criar hábito" }).click();
  await expect(janela).toHaveCount(0);
}

async function editar(pagina: Page, titulo: string) {
  await linha(pagina, titulo).getByRole("button", { name: titulo, exact: true }).click();
  const janela = pagina.getByRole("dialog", { name: "editar hábito" });
  await expect(janela.getByLabel("nome do hábito")).toHaveValue(titulo);
  return janela;
}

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
  await page.locator('.aba-rota[data-rota="corpo"]').click();
  await expect(page.locator(".corpo-agua")).toBeVisible();
});

test.afterEach(() => {
  expect(erros).toEqual([]);
});

test("corpo mostra a água e os hábitos, e as vistas ficam só em tarefas", async ({ page }) => {
  await expect(page.locator("#abas")).toHaveCount(0);
  await expect(page.locator(".corpo-habitos")).toContainText("nenhum hábito ainda");
  await page.locator('.aba-rota[data-rota="tarefas"]').click();
  await expect(page.locator("#abas")).toBeVisible();
  await expect(page.locator(".corpo-habitos")).toHaveCount(0);
});

test("criar um hábito diário, marcar soma a série e o desfazer desmarca", async ({ page }) => {
  await criar(page, "beber chá");
  await expect(aviso(page)).toContainText("hábito criado");
  const t = azulejo(page, "beber chá");
  await expect(t).toContainText("diária");
  await t.getByRole("button").click();
  await expect(t).toHaveClass(/\bfeito\b/);
  await expect(t.locator(".serie")).toHaveText("1");
  await expect(page.locator("#habConta")).toHaveText("1/1");
  await desfazer(page).click();
  await expect(t).not.toHaveClass(/\bfeito\b/);
  await page.reload();
  await expect(page.locator(".boot")).toHaveCount(0, { timeout: 15_000 });
  await expect(t).toBeVisible();
  await expect(t).not.toHaveClass(/\bfeito\b/);
});

test("marcar um dia passado pela semana aumenta a série e fica salvo", async ({ page }) => {
  await criar(page, "caminhar");
  await azulejo(page, "caminhar").getByRole("button").click();
  const ontem = linha(page, "caminhar").locator('[data-dia="2026-12-17"]');
  await ontem.click();
  await expect(ontem).toHaveAttribute("aria-pressed", "true");
  await expect(azulejo(page, "caminhar").locator(".serie")).toHaveText("2");
  await page.reload();
  await expect(page.locator(".boot")).toHaveCount(0, { timeout: 15_000 });
  await expect(ontem).toHaveAttribute("aria-pressed", "true");
});

test("marcar um hábito por intervalo não o tira do dia", async ({ page }) => {
  await page.getByRole("button", { name: "novo hábito" }).click();
  const janela = page.getByRole("dialog", { name: "novo hábito" });
  await janela.getByLabel("nome do hábito").fill("estudar swift");
  await janela.getByRole("button", { name: "de tempo em tempo" }).click();
  await janela.getByLabel("A cada quantos dias").fill("2");
  await janela.getByRole("button", { name: "Criar hábito" }).click();
  const t = azulejo(page, "estudar swift");
  await expect(t).toContainText("a cada 2 dias");
  await t.getByRole("button").click();
  await expect(t).toHaveClass(/\bfeito\b/);
});

test("mudar os dias da semana tira do dia, e o desfazer devolve", async ({ page }) => {
  await criar(page, "lavar roupa");
  const janela = await editar(page, "lavar roupa");
  await janela.getByRole("button", { name: "dias da semana" }).click();
  for (const d of ["seg", "sex"]) await janela.getByRole("button", { name: d, exact: true }).click();
  await janela.getByRole("button", { name: "Pessoal" }).click();
  await janela.getByRole("button", { name: "Salvar" }).click();
  await expect(azulejo(page, "lavar roupa")).toHaveCount(0);
  await expect(linha(page, "lavar roupa")).toBeVisible();
  const outra = await editar(page, "lavar roupa");
  await expect(outra.getByRole("button", { name: "Pessoal" })).toHaveAttribute("aria-pressed", "true");
  await expect(outra.getByRole("button", { name: "qua", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await desfazer(page).click();
  await expect(azulejo(page, "lavar roupa")).toBeVisible();
});

test("arquivar, reabrir, excluir e desfazer", async ({ page }) => {
  await criar(page, "medicar o gato");
  await (await editar(page, "medicar o gato")).getByRole("button", { name: "arquivar" }).click();
  await expect(azulejo(page, "medicar o gato")).toHaveCount(0);
  await expect(linha(page, "medicar o gato")).toContainText("arquivado");
  await (await editar(page, "medicar o gato")).getByRole("button", { name: "reabrir" }).click();
  await expect(azulejo(page, "medicar o gato")).toBeVisible();
  await (await editar(page, "medicar o gato")).getByRole("button", { name: "excluir" }).click();
  await expect(linha(page, "medicar o gato")).toHaveCount(0);
  await expect(aviso(page)).toContainText("excluído");
  await desfazer(page).click();
  await expect(azulejo(page, "medicar o gato")).toBeVisible();
});
