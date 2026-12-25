import { expect, test, type Page } from "@playwright/test";

const TOKEN = "token-e2e";
const aviso = (pagina: Page) => pagina.getByRole("status");
const desfazer = (pagina: Page) => aviso(pagina).getByRole("button", { name: "desfazer" });
const saldo = (pagina: Page, centavos: number) => expect(pagina.locator("[data-saldo]")).toHaveAttribute("data-saldo", String(centavos));
const conta = (pagina: Page, nome: string) => pagina.getByRole("group", { name: "Contas" }).getByRole("button", { name: nome });

const secao = (pagina: Page, id: string) => pagina.locator(`[data-dv="${id}"]`).click();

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

async function lancar(page: Page, digitos: string, descricao: string, opcoes: string[] = []): Promise<void> {
  await page.keyboard.press("l");
  const caixa = page.getByRole("dialog", { name: "novo lançamento" });
  await expect(caixa.getByLabel("Valor do lançamento")).toBeFocused();
  await page.keyboard.type(digitos);
  await caixa.getByLabel("Descrição do lançamento").fill(descricao);
  for (const o of opcoes) await caixa.getByRole("button", { name: o, exact: true }).click();
  await caixa.getByRole("button", { name: "Lançar" }).click();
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
  await expect(page.locator("[data-entradas]")).toHaveAttribute("data-entradas", "0");

  await secao(page, "gastos");
  await page.getByLabel("Nova categoria").fill("mercado");
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-meta='mercado']")).toBeVisible();
  await page.getByLabel("Nova categoria").blur();
  await secao(page, "extrato");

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
  await page.locator(".lanc", { hasText: "feira" }).locator(".lin29").click();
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
  await secao(page, "gastos");
  const linha = page.locator("[data-meta='mercado']");
  await linha.getByRole("button", { name: "Mais 50 reais" }).click();
  await expect(linha.locator(".segs i.on")).toHaveCount(await linha.locator(".segs i").count());
  await linha.getByLabel("Limite de mercado").click();
  await page.keyboard.type("4000");
  await page.keyboard.press("Enter");
  await expect(linha).toHaveClass(/estourou/);
  await desfazer(page).click();
  await expect(linha).not.toHaveClass(/estourou/);
  await linha.getByLabel("Limite de mercado").click();
  await page.keyboard.type("10000");
  await page.keyboard.press("Enter");
  await expect(linha.getByLabel("Limite de mercado")).toHaveValue("100,00");
  await secao(page, "extrato");
  await expect(page.locator("[data-metas]")).toHaveText("50%");
  await expect(page.locator(".categorias .g18")).toContainText("50%");
});

test("a recorrente que vence hoje entra uma vez só e pode ser pausada e excluída", async ({ page }) => {
  await secao(page, "fixas");
  await page.getByRole("button", { name: "Nova conta fixa" }).click();
  const caixa = page.getByRole("dialog", { name: "nova conta fixa" });
  await caixa.getByRole("button", { name: "Salvar" }).click();
  await expect(caixa).toContainText("digite um valor");
  await caixa.getByLabel("Valor do lançamento").pressSequentially("1000");
  await caixa.getByLabel("Descrição do lançamento").fill("assinatura");
  await caixa.getByRole("button", { name: "Salvar" }).click();
  await expect(caixa).toHaveCount(0);
  await secao(page, "extrato");
  await saldo(page, 94_000);

  await secao(page, "fixas");
  const chave = page.getByRole("switch", { name: "assinatura ativa" });
  await expect(chave).toBeChecked();
  await chave.click();
  await expect(chave).not.toBeChecked();
  await chave.click();
  await expect(chave).toBeChecked();
  await page.reload();
  await expect(page.locator(".boot")).toHaveCount(0, { timeout: 15_000 });
  await secao(page, "extrato");
  await saldo(page, 94_000);
  await expect(page.locator(".lanc", { hasText: "assinatura" })).toHaveCount(1);

  await secao(page, "fixas");
  await page.locator(".rec13-abrir", { hasText: "assinatura" }).click();
  await page.getByRole("dialog", { name: "editar conta fixa" }).getByRole("button", { name: "excluir" }).click();
  await expect(page.locator(".rec13")).toHaveCount(0);
  await secao(page, "extrato");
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

test("a previsão diz se um gasto cabe, e o corte mostra a economia do ano", async ({ page }) => {
  await secao(page, "previsao");
  await page.getByLabel("valor para simular").pressSequentially("1000");
  await expect(page.locator("#simVer")).toContainText("cabe.");
  await expect(page.locator("#simVer")).not.toContainText("não cabe.");
  await page.getByLabel("valor para simular").pressSequentially("00000");
  await expect(page.locator("#simVer")).toContainText("não cabe.");

  await secao(page, "gastos");
  await page.getByRole("button", { name: "cortar 25% de mercado" }).click();
  await expect(page.locator("#corteLista")).toContainText("corta R$ 12,50");
  await expect(page.locator(".recorde")).toContainText("R$ 12,50 por mês");
});

test("a meta quase no fim aparece na lista de hoje do início", async ({ page }) => {
  await secao(page, "gastos");
  const limite = page.getByLabel("Limite de mercado");
  await limite.click();
  await page.keyboard.type("5500");
  await page.keyboard.press("Enter");
  await expect(limite).toHaveValue("55,00");
  await page.keyboard.press("Escape");
  await page.locator('.aba-rota[data-rota="inicio"]').click();
  await page.locator('[data-aviso="mercado"]').click();
  await expect(page.locator('[data-secao="gastos"]')).toBeVisible();
});

test("a categoria muda direto na linha do extrato", async ({ page }) => {
  const linha = page.locator(".lanc", { hasText: "assinatura" });
  await linha.getByLabel("categoria de assinatura").selectOption({ label: "mercado" });
  await expect(aviso(page)).toContainText("assinatura · mercado");
  await expect(page.locator(".ficha13")).toHaveCount(0);
  await desfazer(page).click();
  await expect(linha.getByLabel("categoria de assinatura")).toHaveValue("");
});
