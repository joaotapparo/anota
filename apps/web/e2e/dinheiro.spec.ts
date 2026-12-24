import { expect, test, type Page } from "@playwright/test";

const TOKEN = "token-e2e";
const aviso = (pagina: Page) => pagina.getByRole("status");
const desfazer = (pagina: Page) => aviso(pagina).getByRole("button", { name: "desfazer" });
const saldo = (pagina: Page, centavos: number) => expect(pagina.locator("[data-saldo]")).toHaveAttribute("data-saldo", String(centavos));
const conta = (pagina: Page, nome: string) => pagina.getByRole("group", { name: "Contas" }).getByRole("button", { name: nome });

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
  await expect(page.locator(".boot")).toHaveCount(0, { timeout: 15_000 });
  await expect(page.locator(".t-dinheiro")).toBeVisible();
});

test.afterEach(() => {
  expect(erros).toEqual([]);
});

async function lancar(page: Page, digitos: string, descricao: string, opcoes: string[] = []): Promise<void> {
  await page.keyboard.press("l");
  const caixa = page.getByRole("dialog", { name: "novo lançamento" });
  await expect(caixa.getByLabel("Valor do lançamento")).toBeFocused();
  await page.keyboard.type(digitos);
  await caixa.getByLabel("Descrição do lançamento").fill(descricao);
  for (const o of opcoes) await caixa.getByRole("button", { name: o, exact: true }).click();
  await caixa.getByRole("button", { name: "lançar" }).click();
  await expect(caixa).toHaveCount(0);
}

test("começa criando a conta, ajusta o saldo e lança gasto e entrada", async ({ page }) => {
  await page.getByLabel("Nome da conta").fill("corrente");
  await page.keyboard.press("Enter");
  await saldo(page, 0);

  await page.getByRole("button", { name: "ajustar saldo da conta" }).click();
  const ajuste = page.getByRole("dialog", { name: "ajustar saldo" });
  await ajuste.getByLabel("Saldo real").pressSequentially("100000");
  await expect(ajuste).toContainText("ajuste de +R$ 1.000,00");
  await page.keyboard.press("Enter");
  await saldo(page, 100_000);
  await expect(page.locator("[data-entradas]")).toHaveText("+R$ 0,00");

  await page.getByRole("group", { name: "Seções" }).getByRole("button", { name: "metas" }).click();
  await page.getByLabel("Nova categoria").fill("mercado");
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-meta='mercado']")).toBeVisible();
  await page.getByLabel("Nova categoria").blur();

  await lancar(page, "4590", "feira", ["mercado"]);
  await saldo(page, 95_410);
  await lancar(page, "20000", "venda", ["entrada"]);
  await saldo(page, 115_410);
  await desfazer(page).click();
  await saldo(page, 95_410);

  await page.reload();
  await expect(page.locator(".boot")).toHaveCount(0, { timeout: 15_000 });
  await saldo(page, 95_410);
  await expect(page.locator(".lanc")).toHaveCount(1);
});

test("a ficha edita, duplica, exclui e desfaz", async ({ page }) => {
  await page.locator(".lanc", { hasText: "feira" }).click();
  const ficha = page.locator(".ficha13");
  await ficha.getByLabel("Valor").click();
  await page.keyboard.type("5000");
  await page.keyboard.press("Enter");
  await saldo(page, 95_000);
  await expect(aviso(page)).toContainText("salvo");
  await ficha.getByRole("button", { name: "entrada" }).click();
  await saldo(page, 105_000);
  await desfazer(page).click();
  await saldo(page, 95_000);

  await page.keyboard.press("d");
  await saldo(page, 90_000);
  await expect(aviso(page)).toContainText("duplicado");
  await page.keyboard.press("Backspace");
  await saldo(page, 95_000);
  await expect(ficha).toHaveCount(0);
  await desfazer(page).click();
  await saldo(page, 90_000);
  await expect(ficha).toBeVisible();
  await page.keyboard.press("Backspace");
  await saldo(page, 95_000);
  await expect(page.locator(".lanc")).toHaveCount(1);
});

test("a meta sobe pelo botão e pelo campo, estoura e o desfazer volta", async ({ page }) => {
  await page.getByRole("group", { name: "Seções" }).getByRole("button", { name: "metas" }).click();
  const linha = page.locator("[data-meta='mercado']");
  await linha.getByRole("button", { name: "Mais 50 reais" }).click();
  await expect(page.locator("[data-metas]")).toHaveText("100%");
  await linha.getByLabel("Limite de mercado").click();
  await page.keyboard.type("4000");
  await page.keyboard.press("Enter");
  await expect(linha).toHaveClass(/estourou/);
  await desfazer(page).click();
  await expect(linha).not.toHaveClass(/estourou/);
  await linha.getByLabel("Limite de mercado").click();
  await page.keyboard.type("10000");
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-metas]")).toHaveText("50%");
  await expect(page.locator(".categorias li")).toContainText("50%");
});

test("a recorrente que vence hoje entra uma vez só e pode ser pausada e excluída", async ({ page }) => {
  const recorrentes = page.getByRole("group", { name: "Seções" }).getByRole("button", { name: "recorrentes" });
  await recorrentes.click();
  await page.getByRole("button", { name: "+ nova recorrente" }).click();
  const caixa = page.getByRole("dialog", { name: "nova recorrente" });
  await caixa.getByRole("button", { name: "salvar" }).click();
  await expect(caixa).toContainText("digite um valor");
  await caixa.getByLabel("Valor do lançamento").pressSequentially("1000");
  await caixa.getByLabel("Descrição do lançamento").fill("assinatura");
  await caixa.getByRole("button", { name: "salvar" }).click();
  await saldo(page, 94_000);

  const chave = page.getByRole("switch", { name: "assinatura ativa" });
  await expect(chave).toBeChecked();
  await chave.click();
  await expect(chave).not.toBeChecked();
  await chave.click();
  await expect(chave).toBeChecked();
  await page.reload();
  await expect(page.locator(".boot")).toHaveCount(0, { timeout: 15_000 });
  await saldo(page, 94_000);
  await expect(page.locator(".lanc", { hasText: "assinatura" })).toHaveCount(1);

  await recorrentes.click();
  await page.locator(".rec13-abrir", { hasText: "assinatura" }).click();
  await page.getByRole("dialog", { name: "editar recorrente" }).getByRole("button", { name: "excluir" }).click();
  await expect(page.locator(".rec13")).toHaveCount(0);
  await saldo(page, 94_000);
});

test("o filtro de conta e o mês mudam o extrato, e o esc fecha a janela de lançar", async ({ page }) => {
  await expect(page.locator(".lanc")).toHaveCount(2);
  await conta(page, "corrente").click();
  await expect(page.locator(".dica13")).toContainText("só corrente");
  await page.getByRole("button", { name: "Mês anterior" }).click();
  await expect(page.locator(".lanc")).toHaveCount(0);
  await page.getByRole("button", { name: "Próximo mês" }).click();
  await expect(page.locator(".lanc")).toHaveCount(2);
  await page.keyboard.press("l");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator(".t-dinheiro")).toBeVisible();
});

test("clicar no meio do valor não troca a ordem dos dígitos (regressão)", async ({ page }) => {
  await page.keyboard.press("l");
  const valor = page.getByLabel("Valor do lançamento");
  await valor.evaluate((campo: HTMLInputElement) => campo.setSelectionRange(1, 1));
  await valor.pressSequentially("1000");
  await expect(valor).toHaveValue("10,00");
  await page.keyboard.press("Escape");
});
