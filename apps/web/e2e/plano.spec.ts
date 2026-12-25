import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

const TOKEN = "token-e2e";
const FOTOS = process.env.ANOTA_FOTOS;
const foto = async (pagina: Page, nome: string): Promise<void> => {
  if (FOTOS === undefined) return;
  await pagina.waitForTimeout(500);
  await pagina.screenshot({ path: `${FOTOS}/${nome}.png` });
};
const em = (hora: string): Date => new Date(`2027-03-10T${hora}:00-03:00`);

let erros: string[] = [];

test.describe.configure({ mode: "serial" });

async function entrar(page: Page, hora: string): Promise<void> {
  await page.clock.setFixedTime(em(hora));
  await page.goto("/");
  await page.getByLabel("Token").fill(TOKEN);
  await page.keyboard.press("Enter");
  await expect(page.locator(".t-inicio")).toBeVisible({ timeout: 15_000 });
  await expect(page.locator(".boot")).toHaveCount(0, { timeout: 15_000 });
}

const capturar = async (page: Page, texto: string): Promise<void> => {
  const entrada = page.getByLabel("Anotar tarefa ou gasto");
  await entrada.fill(texto);
  await entrada.press("Enter");
  await expect(entrada).toHaveValue("");
};

type Linha = { id: string; status?: string; deleted_at: string | null };

async function limpar(request: APIRequestContext): Promise<void> {
  const headers = { Authorization: `Bearer ${TOKEN}` };
  const { tasks, shopping_items } = (await (await request.get("/v1/sync", { headers })).json()) as { tasks: Linha[]; shopping_items: Linha[] };
  for (const t of tasks) if (t.status === "open" && t.deleted_at === null) await request.delete(`/v1/tasks/${t.id}`, { headers });
  for (const c of shopping_items) if (c.deleted_at === null) await request.delete(`/v1/compras/${c.id}`, { headers });
}

test.beforeAll(({ request }) => limpar(request));
test.afterAll(({ request }) => limpar(request));

test.beforeEach(({ page }) => {
  erros = [];
  page.on("pageerror", (erro) => erros.push(erro.message));
  page.on("console", (mensagem) => {
    if (mensagem.type() === "error") erros.push(mensagem.text());
  });
});

test.afterEach(() => {
  expect(erros).toEqual([]);
});

test("o plano sugere uma coisa, quebra em 10 minutos, cronometra e conta o pedaço", async ({ page }) => {
  await entrar(page, "18:00");
  await capturar(page, "zz procurar falhas hoje 18h");
  await page.locator("[data-agora15]").click();
  const caixa = page.locator("dialog.lancar");
  await expect(caixa.locator("[data-sugestao]")).toHaveText("zz procurar falhas");
  await foto(page, "50-e-agora");
  await caixa.getByRole("button", { name: "quebrar" }).click();
  await caixa.getByLabel("Primeiro passo").fill("ler as regras");
  await caixa.getByRole("button", { name: "usar este passo" }).click();
  await expect(caixa.locator(".plano15-passo")).toHaveText("ler as regras");
  await caixa.getByRole("button", { name: "começar" }).click();
  await expect(caixa).toHaveCount(0);
  await expect(page.locator("#hHora")).toHaveText("10:00");
  await page.clock.setFixedTime(em("18:04"));
  await expect(page.locator("#hHora")).toHaveText("06:00");
  await page.locator("[data-agora15]").click();
  await expect(caixa.locator("[data-tempo]")).toHaveText("06:00");
  await foto(page, "51-cronometro");
  await caixa.getByRole("button", { name: "terminei este passo" }).click();
  await expect(caixa.locator(".plano15-aviso")).toContainText("pedaço feito");
  await expect(caixa.locator("[data-sugestao]", { hasText: "zz procurar falhas" })).toHaveCount(0);
});

test("adiar em três dias pede uma saída, e a compra decidida vai para a lista com limite", async ({ page }) => {
  await entrar(page, "18:30");
  await capturar(page, "comprar um tênis hoje 18h30");
  const caixa = page.locator("dialog.lancar");
  for (const [i, dia] of ["2027-03-10", "2027-03-11", "2027-03-12"].entries()) {
    await page.clock.setFixedTime(new Date(`${dia}T18:30:00-03:00`));
    if (i > 0) {
      await page.reload();
      await expect(page.locator(".boot")).toHaveCount(0, { timeout: 15_000 });
    }
    await page.locator("[data-agora15]").click();
    await expect(caixa.locator("[data-sugestao]")).toHaveText("comprar um tênis");
    await caixa.getByRole("button", { name: "não agora" }).click();
    await expect(caixa.locator(".plano15-aviso")).toContainText(i === 2 ? "adiada 3 vezes" : "fica para depois");
  }
  await foto(page, "52-saida");
  await caixa.getByRole("button", { name: /Transformar em decisão/ }).click();
  await caixa.getByRole("button", { name: "Mais 50 reais" }).click();
  await foto(page, "53-decisao");
  await caixa.getByRole("button", { name: "comprar até R$ 250" }).click();
  await expect(caixa.locator(".plano15-aviso")).toContainText("na lista");
  await page.keyboard.press("Escape");
  await page.keyboard.press("2");
  await page.locator('[data-vista="compras"]').click();
  await expect(page.locator("#comLista").getByText("até R$ 250")).toBeVisible();
});

test("aceitar o plano, trocar e fechar o dia", async ({ page }) => {
  await entrar(page, "19:00");
  for (const t of ["zz regar as plantas hoje", "zz ligar para a oficina hoje", "zz separar documentos hoje", "zz limpar a mesa hoje"]) await capturar(page, t);
  await page.getByRole("button", { name: "seu dia" }).click();
  const caixa = page.locator("dialog.lancar");
  const linhas = caixa.locator(".plano15-lista li");
  await expect(linhas).toHaveCount(3);
  const primeira = (await linhas.first().locator("b").textContent()) ?? "";
  await caixa.getByRole("button", { name: `Trocar ${primeira}` }).click();
  await expect(caixa.locator(".plano15-lista")).not.toContainText(primeira);
  await expect(linhas).toHaveCount(3);
  await caixa.getByRole("button", { name: "aceitar o plano" }).click();
  await expect(caixa.getByRole("button", { name: "plano aceito" })).toBeDisabled();
  await foto(page, "54-seu-dia");
  await caixa.getByRole("button", { name: "fechar o dia" }).first().click();
  await expect(linhas.first()).toBeVisible();
  await foto(page, "55-fechar");
  await caixa.getByRole("button", { name: "fechar o dia" }).last().click();
  await expect(caixa.getByRole("heading", { name: "Dia fechado. Boa noite." })).toBeVisible({ timeout: 20_000 });
  await page.keyboard.press("Escape");
  await foto(page, "56-inicio");
});

test("a ficha grava duração, lugar e tipo", async ({ page }) => {
  await entrar(page, "20:00");
  await capturar(page, "zz revisar o contrato hoje");
  await page.locator(".d-t", { hasText: "zz revisar o contrato" }).locator(".d-tt").click();
  const casa = page.locator('[data-plano-campo="place"]', { hasText: "casa" });
  await casa.click();
  await expect(casa).toHaveAttribute("aria-pressed", "true");
  await page.locator('[data-plano-campo="kind"]', { hasText: "sessão" }).click();
  await page.reload();
  await expect(page.locator(".boot")).toHaveCount(0, { timeout: 15_000 });
  await page.locator(".tarefa", { hasText: "zz revisar o contrato" }).click();
  await expect(casa).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('[data-plano-campo="kind"]', { hasText: "sessão" })).toHaveAttribute("aria-pressed", "true");
});
