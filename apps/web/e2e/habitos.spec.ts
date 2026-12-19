import { expect, test, type Page } from "@playwright/test";

const TOKEN = "token-e2e";
const PESSOAL = "01a283df-9e00-7000-8000-000000000002";

const habito = (pagina: Page, titulo: string) => pagina.locator(".tarefa.habito", { has: pagina.locator(".titulo-tarefa", { hasText: titulo }) });
const desfazer = (pagina: Page) => pagina.getByRole("status").getByRole("button", { name: "desfazer" });
const aviso = (pagina: Page) => pagina.getByRole("status");

async function entrar(pagina: Page) {
  await pagina.goto("/");
  await pagina.getByLabel("Token").fill(TOKEN);
  await pagina.keyboard.press("Enter");
  await expect(pagina.getByLabel("Capturar tarefa")).toBeVisible({ timeout: 15_000 });
  await expect(pagina.locator(".boot")).toHaveCount(0, { timeout: 15_000 });
}

async function irAHabitos(pagina: Page) {
  await pagina.locator('.aba[data-modulo="habitos"]').click();
  await expect(pagina.getByLabel("Capturar hábito")).toBeVisible();
  await expect(pagina.locator(".semana-celula")).toHaveCount(7);
}

async function capturarHabito(pagina: Page, texto: string) {
  const entrada = pagina.getByLabel("Capturar hábito");
  await entrada.fill(texto);
  await entrada.press("Enter");
  await expect(entrada).toHaveValue("");
}

async function abrirFicha(pagina: Page, titulo: string) {
  await habito(pagina, titulo).locator(".titulo-tarefa").click();
  await expect(pagina.locator(".ficha-foco")).toBeVisible();
  await expect(pagina.locator(".foco-titulo")).toHaveText(titulo);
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

test("o módulo de hábitos troca a semana pelo trilho e esconde as vistas", async ({ page }) => {
  await expect(page.locator("#abas")).toBeVisible();
  await expect(page.locator(".trilho")).toBeVisible();
  await irAHabitos(page);
  await expect(page.locator("#abas")).toBeHidden();
  await expect(page.locator(".trilho")).toHaveCount(0);
  await expect(page.locator(".titulo")).toContainText("hábitos");
  await expect(page.locator(".semana-celula.is-hoje")).toHaveCount(1);
  await expect(page.locator(".lista-vazia")).toContainText("nenhum hábito");
  await page.locator('.aba[data-modulo="tarefas"]').click();
  await expect(page.locator("#abas")).toBeVisible();
  await expect(page.locator(".semana")).toHaveCount(0);
  await expect(page.locator(".trilho")).toBeVisible();
});

test("capturar cria um hábito diário, marcar anima e o desfazer desmarca", async ({ page }) => {
  await irAHabitos(page);
  await capturarHabito(page, 'anota "beber água"');
  const linha = habito(page, "beber água");
  await expect(linha).toBeVisible();
  await expect(page.locator('[data-grupo="hoje"] .tarefa.habito', { hasText: "beber água" })).toHaveCount(1);
  await expect(linha.locator(".ficha", { hasText: "diária" })).toBeVisible();
  await expect(aviso(page)).toContainText("hábito criado");
  await expect(page.locator(".status .fim")).toHaveText("0/1");

  await linha.locator(".caixa").click();
  await expect(linha).toHaveClass(/is-feita/);
  await expect(page.locator(".status .fim")).toHaveText("1/1");
  await expect(aviso(page)).toContainText("feito · série de 1");
  await expect(page.locator(".semana-celula.is-hoje .q")).toHaveText("01/01");
  await desfazer(page).click();
  await expect(linha).not.toHaveClass(/is-feita/);
  await expect(page.locator(".status .fim")).toHaveText("0/1");

  await page.reload();
  await irAHabitos(page);
  await expect(linha).toBeVisible();
  await expect(linha).not.toHaveClass(/is-feita/);
});

test("marcar um hábito por intervalo não o tira do dia", async ({ page }) => {
  await irAHabitos(page);
  await capturarHabito(page, "estudar swift");
  await abrirFicha(page, "estudar swift");
  await page.getByLabel("A cada quantos dias").fill("2");
  await expect(aviso(page)).toContainText("a cada 2 dias");
  await expect(habito(page, "estudar swift").locator(".ficha", { hasText: "a cada 2 dias" })).toBeVisible();
  await habito(page, "estudar swift").locator(".caixa").click();
  await expect(habito(page, "estudar swift")).toHaveClass(/is-feita/);
  await expect(page.locator('[data-grupo="hoje"] .tarefa.habito', { hasText: "estudar swift" })).toHaveCount(1);
  await expect(habito(page, "estudar swift")).not.toHaveClass(/fora-do-dia/);
});

test("a ficha muda a frequência e a área, com desfazer", async ({ page }) => {
  await irAHabitos(page);
  await capturarHabito(page, "lavar roupa");
  await abrirFicha(page, "lavar roupa");
  await page.locator('.painel [data-hfreq][data-tipo="semanal"][data-dia="3"]').click();
  await expect(aviso(page)).toContainText("repete qua");
  await expect(habito(page, "lavar roupa")).toHaveClass(/fora-do-dia/);
  await expect(page.locator('[data-grupo="fora"] .tarefa.habito', { hasText: "lavar roupa" })).toHaveCount(1);
  await desfazer(page).click();
  await expect(habito(page, "lavar roupa")).not.toHaveClass(/fora-do-dia/);

  await habito(page, "lavar roupa").locator(".titulo-tarefa").click();
  await page.locator(`.painel [data-harea][data-destino="${PESSOAL}"]`).click();
  await expect(aviso(page)).toContainText("movido para");
  await expect(page.locator(`.painel [data-harea][data-destino="${PESSOAL}"].is-on`)).toHaveCount(1);
  await expect(habito(page, "lavar roupa").locator(".ficha", { hasText: "pe" })).toBeVisible();
});

test("excluir pela ficha, desfazer recria, e os atalhos valem para hábitos", async ({ page }) => {
  await irAHabitos(page);
  await capturarHabito(page, "medicar o gato");
  await abrirFicha(page, "medicar o gato");
  await page.locator(".painel [data-excluir]").click();
  await expect(habito(page, "medicar o gato")).toHaveCount(0);
  await expect(aviso(page)).toContainText("hábito excluído");
  await desfazer(page).click();
  await expect(habito(page, "medicar o gato")).toBeVisible();

  await page.keyboard.press("Enter");
  await expect(habito(page, "medicar o gato")).toHaveClass(/is-feita/);
  await habito(page, "medicar o gato").locator(".titulo-tarefa").click();
  await page.keyboard.press("Backspace");
  await expect(habito(page, "medicar o gato")).toHaveCount(0);
});
