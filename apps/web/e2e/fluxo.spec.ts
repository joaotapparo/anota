import { expect, test, type Page } from "@playwright/test";

const TOKEN = "token-e2e";
const PESSOAL = "01a283df-9e00-7000-8000-000000000002";

function tarefa(pagina: Page, titulo: string) {
  return pagina.locator(".tarefa", { has: pagina.locator(".titulo-tarefa", { hasText: titulo }) });
}

async function entrar(pagina: Page) {
  await pagina.clock.setFixedTime(new Date("2026-12-18T15:00:00-03:00"));
  await pagina.goto("/#tarefas");
  await pagina.getByLabel("Token").fill(TOKEN);
  await pagina.keyboard.press("Enter");
  await esperarConsole(pagina);
}

async function esperarConsole(pagina: Page) {
  await expect(pagina.locator(".t-tarefas")).toBeVisible({ timeout: 15_000 });
  await expect(pagina.locator(".boot")).toHaveCount(0, { timeout: 15_000 });
}

async function capturar(pagina: Page, texto: string) {
  await pagina.getByRole("button", { name: "Anotar" }).click();
  const entrada = pagina.getByLabel("Capturar tarefa");
  await entrada.fill(texto);
  await entrada.press("Enter");
  await expect(entrada).toHaveCount(0);
}

async function irPara(pagina: Page, vista: string) {
  if (vista.startsWith("area:")) {
    await pagina.locator('.aba[data-vista="abertas"]').click();
    const peca = pagina.locator(`[data-area="${vista.slice(5)}"]`);
    await peca.click();
    await expect(pagina.locator(".filtro13").first()).toContainText("só pessoal");
    return;
  }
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

test("captura → triagem → conclusão, numa lista só", async ({ page }) => {
  await page.keyboard.press("n");
  await expect(page.getByLabel("Capturar tarefa")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByLabel("Capturar tarefa")).toHaveCount(0);

  await capturar(page, "pagar conta amanhã 9h");
  await capturar(page, "ligar para o banco hoje 15h");

  await expect(page.locator(".aba").first()).toHaveAttribute("data-vista", "abertas");
  await expect(page.locator('[data-vista="inbox"], [data-vista="todas"], [data-vista="hoje"]')).toHaveCount(0);
  await expect(page.locator('[data-grupo="hoje"]')).toContainText("ligar para o banco");
  await expect(page.locator('[data-grupo="proximas"]')).toContainText("pagar conta");
  const conta = tarefa(page, "pagar conta");
  await expect(conta).toHaveCount(1);

  await conta.locator(`.tri-ar[data-destino="${PESSOAL}"]`).click();
  await expect(page.getByRole("status")).toContainText("movida para Pessoal");
  await expect(conta.locator(".tri-ar")).toHaveCount(0);

  await irPara(page, `area:${PESSOAL}`);
  await expect(tarefa(page, "pagar conta")).toBeVisible();

  await expect(page.locator('[data-grupo="proximas"]')).toHaveCount(1);
  await irPara(page, "abertas");
  const banco = tarefa(page, "ligar para o banco");
  await banco.locator(".check").click();
  await expect(banco).toHaveClass(/\bfeita\b/);
  await expect(banco.locator(".check")).toHaveAttribute("aria-label", "Reabrir");

  await page.reload();
  await esperarConsole(page);
  await expect(tarefa(page, "ligar para o banco")).toHaveClass(/\bfeita\b/);
  await irPara(page, `area:${PESSOAL}`);
  await expect(tarefa(page, "pagar conta")).toBeVisible();
});

test("enter conclui a tarefa selecionada com a ficha aberta (regressão)", async ({ page }) => {
  await capturar(page, "treinar hoje");
  await expect(tarefa(page, "treinar")).toBeVisible();
  await tarefa(page, "treinar").locator(".titulo-tarefa").click();
  await expect(page.locator(".ficha-foco")).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(tarefa(page, "treinar")).toHaveClass(/\bfeita\b/);
  await expect(page.getByRole("status")).toContainText("concluída");
  await tarefa(page, "treinar").locator(".titulo-tarefa").click();
  await expect(page.locator(".ficha-titulo")).toHaveText("treinar");
  await page.keyboard.press("Enter");
  await expect(tarefa(page, "treinar")).not.toHaveClass(/\bfeita\b/);
});

test("dentro do campo, n é texto e não atalho", async ({ page }) => {
  await capturar(page, "primeira captura");
  await page.keyboard.press("n");
  await expect(page.getByLabel("Capturar tarefa")).toBeFocused();
  await page.keyboard.type("nova captura");
  await page.keyboard.press("Enter");
  await expect(tarefa(page, "primeira captura")).toBeVisible();
  await expect(page.locator(".titulo-tarefa", { hasText: /^nova captura$/ })).toBeVisible();
});

test("sem rede, a mudança que falhou fica no aviso e pode ser tentada de novo", async ({ page }) => {
  await capturar(page, "tarefa sem rede hoje 9h");
  await page.route("**/v1/**", (rota) => rota.abort());
  await tarefa(page, "tarefa sem rede").locator(".check").click();
  await expect(page.getByRole("status")).toContainText("não salvou");
  await expect(tarefa(page, "tarefa sem rede")).not.toHaveClass(/\bfeita\b/);
  await page.unroute("**/v1/**");
  await page.getByRole("status").getByRole("button", { name: "tentar de novo" }).click();
  await expect(tarefa(page, "tarefa sem rede")).toHaveClass(/\bfeita\b/);
  erros = erros.filter((e) => !e.includes("ERR_FAILED"));
});

test("o pomodoro conta o foco, segue com a janela fechada e recarrega de onde estava", async ({ page }) => {
  await capturar(page, "tarefa do foco hoje 9h");
  await page.keyboard.press("f");
  const caixa = page.locator("dialog.lancar");
  await expect(caixa.locator("[data-pomodoro]")).toHaveText("25:00");
  await caixa.getByLabel("Tarefa do foco").selectOption({ label: "tarefa do foco" });
  await caixa.getByRole("button", { name: "começar" }).click();
  await page.clock.setFixedTime(new Date("2026-12-18T15:10:00-03:00"));
  await expect(caixa.locator("[data-pomodoro]")).toHaveText("15:00");
  await caixa.getByRole("button", { name: "pausar" }).click();
  await page.clock.setFixedTime(new Date("2026-12-18T15:20:00-03:00"));
  await expect(caixa.getByRole("button", { name: "continuar" })).toBeVisible();
  await expect(caixa.locator("[data-pomodoro]")).toHaveText("15:00");
  await caixa.getByRole("button", { name: "continuar" }).click();
  await page.keyboard.press("Escape");
  await expect(page.locator("#pomoLado")).toContainText("tarefa do foco");
  await expect(page.locator("#pomoLado")).toHaveClass(/correndo/);

  await page.reload();
  await esperarConsole(page);
  await expect(page.locator("#pomoLado")).toContainText("15:00");
  await page.clock.setFixedTime(new Date("2026-12-18T15:36:00-03:00"));
  await expect(page.getByRole("status")).toContainText("pausa de 5 min");
  await expect(page.locator("#pomoLado")).toContainText("1 feito hoje");
  await expect(page.locator("#pomoLado")).not.toHaveClass(/correndo/);
  await page.keyboard.press("f");
  await expect(caixa.locator("[data-fase]")).toHaveText("pausa · 1 de 4");
  await caixa.getByRole("button", { name: "voltar ao foco" }).click();
  await expect(caixa.locator("[data-fase]")).toHaveText("foco · 2 de 4");
  await caixa.getByRole("button", { name: "parar" }).click();
  await expect(caixa.locator("[data-pomodoro]")).toHaveText("25:00");
});

test("capturar dentro de uma área deixa a tarefa na área, sem pedir área depois (regressão)", async ({ page }) => {
  await irPara(page, `area:${PESSOAL}`);
  await capturar(page, "comprar pilhas");
  await capturar(page, "consulta no dentista sexta 10h");
  await expect(tarefa(page, "comprar pilhas")).toBeVisible();
  await expect(tarefa(page, "consulta no dentista")).toBeVisible();

  await irPara(page, "abertas");
  await expect(tarefa(page, "comprar pilhas").locator(".tri-ar")).toHaveCount(0);
  await expect(tarefa(page, "consulta no dentista").locator(".tri-ar")).toHaveCount(0);

  await page.reload();
  await esperarConsole(page);
  await irPara(page, `area:${PESSOAL}`);
  await expect(tarefa(page, "comprar pilhas")).toBeVisible();
});

test.describe("com animações", () => {
  test.use({ reducedMotion: "no-preference" });

  test("a ficha acompanha a troca de tarefa (regressão)", async ({ page }) => {
    await capturar(page, "primeira do foco hoje 9h");
    await capturar(page, "segunda do foco hoje 10h");
    await tarefa(page, "primeira do foco").locator(".titulo-tarefa").click();
    await expect(page.locator(".ficha-titulo")).toHaveText("primeira do foco");
    await tarefa(page, "segunda do foco").locator(".titulo-tarefa").click();
    await expect(page.locator(".ficha-titulo")).toHaveText("segunda do foco");
  });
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

const desfazer = (pagina: Page) => pagina.getByRole("status").getByRole("button", { name: "desfazer" });

async function abrirFicha(pagina: Page, titulo: string) {
  await tarefa(pagina, titulo).locator(".titulo-tarefa").click();
  await expect(pagina.locator(".ficha-foco")).toBeVisible();
  await expect(pagina.locator(".ficha-titulo")).toHaveText(titulo);
}

test("a ficha edita título e nota, e salva no servidor", async ({ page }) => {
  await capturar(page, "titulo antigo hoje 9h");
  await abrirFicha(page, "titulo antigo");

  await page.locator(".ficha-titulo").click();
  await page.getByLabel("Título da tarefa").fill("titulo novo");
  await page.keyboard.press("Enter");
  await expect(page.locator(".ficha-titulo")).toHaveText("titulo novo");
  await expect(tarefa(page, "titulo novo")).toBeVisible();
  await expect(page.getByRole("status")).toContainText("salvo");

  await page.locator(".nota-caixa").click();
  await page.getByLabel("Nota da tarefa").fill("nota com #tag");
  await page.locator(".foco-olho").click();
  await expect(page.locator(".nota-caixa .tag")).toHaveText("#tag");
  await expect(tarefa(page, "titulo novo").getByRole("img", { name: "Tem nota" })).toBeVisible();

  await page.locator(".ficha-titulo").click();
  await page.getByLabel("Título da tarefa").fill("  ");
  await page.keyboard.press("Enter");
  await expect(page.locator(".ficha-titulo")).toHaveText("titulo novo");

  await page.reload();
  await esperarConsole(page);
  await expect(tarefa(page, "titulo novo").getByRole("img", { name: "Tem nota" })).toBeVisible();
  await abrirFicha(page, "titulo novo");
  await expect(page.locator(".nota-caixa")).toHaveText("nota com #tag");
});

test("a ficha muda a data, o destino, a repetição e o hoje, com desfazer", async ({ page }) => {
  await capturar(page, "tarefa da data hoje 9h");
  await abrirFicha(page, "tarefa da data");
  await expect(page.locator('[data-dias="0"]')).toHaveClass(/\bon\b/);

  await page.locator('[data-dias="1"]').click();
  await expect(page.locator('[data-grupo="proximas"]')).toContainText("tarefa da data");
  await expect(page.getByRole("status")).toContainText("amanhã");
  await desfazer(page).click();
  await expect(page.locator('[data-grupo="hoje"]')).toContainText("tarefa da data");

  await page.getByLabel("Quando").click();
  await page.getByLabel("Hora").fill("15:00");
  await page.keyboard.press("Enter");
  await expect(tarefa(page, "tarefa da data")).toContainText("15:00");
  await page.getByLabel("Mês anterior").click();
  await expect(page.locator(".cal-topo")).toContainText("novembro 2026");
  await page.getByLabel("Próximo mês").click();
  await page.getByLabel("Próximo mês").click();
  await expect(page.locator(".cal-topo")).toContainText("janeiro 2027");
  await page.getByLabel("15/01/2027").click();
  await expect(page.locator(".calendario")).toHaveCount(0);
  await expect(page.locator('[data-grupo="proximas"]')).toContainText("tarefa da data");
  await expect(page.getByRole("status")).toContainText("15 · 15:00");
  await desfazer(page).click();
  await expect(page.locator('[data-dias="0"]')).toHaveClass(/\bon\b/);
  await expect(page.locator(".ficha-titulo")).toHaveText("tarefa da data");

  await expect(tarefa(page, "tarefa da data").locator(".tri-ar").first()).toBeVisible();
  await page.locator(`.ficha [data-destino="${PESSOAL}"]`).click();
  await expect(page.getByRole("status")).toContainText("movida para Pessoal");
  await expect(tarefa(page, "tarefa da data").locator(".tri-ar")).toHaveCount(0);
  await desfazer(page).click();
  await expect(tarefa(page, "tarefa da data").locator(".tri-ar").first()).toBeVisible();
  await expect(page.locator(".ficha-titulo")).toHaveText("tarefa da data");
  await expect(page.locator(`.ficha [data-destino="${PESSOAL}"]`)).not.toHaveClass(/\bon\b/);
  await expect(page.locator('.ficha [data-destino="inbox"]')).toHaveClass(/\bon\b/);

  await page.locator('[data-valor="semanal"]').click();
  await expect(tarefa(page, "tarefa da data").getByRole("img", { name: "Repete semanal" })).toBeVisible();
  await page.locator("[data-fixar]").click();
  await expect(page.locator("[data-fixar]")).toHaveClass(/\bon\b/);

  await page.reload();
  await esperarConsole(page);
  await expect(tarefa(page, "tarefa da data").getByRole("img", { name: "Repete semanal" })).toBeVisible();
  await abrirFicha(page, "tarefa da data");
  await expect(page.locator("[data-fixar]")).toHaveClass(/\bon\b/);
});

test("a ficha duplica e exclui, com desfazer", async ({ page }) => {
  await capturar(page, "original para copiar hoje 9h");
  await abrirFicha(page, "original para copiar");
  const linhas = page.locator(".tarefa", { hasText: "original para copiar" });

  await page.locator("[data-duplicar]").click();
  await expect(linhas).toHaveCount(2);
  await desfazer(page).click();
  await expect(linhas).toHaveCount(1);

  await page.locator("[data-excluir]").click();
  await expect(linhas).toHaveCount(0);
  await expect(page.getByRole("status")).toContainText("excluída");
  await desfazer(page).click();
  await expect(linhas).toHaveCount(1);

  await page.reload();
  await esperarConsole(page);
  await expect(linhas).toHaveCount(1);
});

test("os atalhos da ficha: t, e, d, p e backspace", async ({ page }) => {
  await capturar(page, "tarefa dos atalhos hoje 9h");
  await abrirFicha(page, "tarefa dos atalhos");

  await page.locator(".foco-olho").click();
  await page.keyboard.press("t");
  await expect(page.getByLabel("Título da tarefa")).toBeFocused();
  await page.keyboard.press("Escape");
  await page.keyboard.press("e");
  await expect(page.getByLabel("Nota da tarefa")).toBeFocused();
  await page.keyboard.press("Escape");
  await page.keyboard.press("d");
  await expect(page.getByLabel("Quando")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.locator(".calendario")).toHaveCount(0);
  await expect(page.locator(".ficha-foco")).toBeVisible();
  await page.locator(".foco-olho").click();
  await page.keyboard.press("p");
  await expect(page.locator("[data-fixar]")).toHaveClass(/\bon\b/);
  await page.keyboard.press("Backspace");
  await expect(tarefa(page, "tarefa dos atalhos")).toHaveCount(0);
  await desfazer(page).click();
  await expect(tarefa(page, "tarefa dos atalhos")).toBeVisible();
});

test("apagar logo depois de editar espera a edição chegar, e o desfazer continua valendo (regressão)", async ({ page }) => {
  await capturar(page, "tarefa apagada às pressas hoje 9h");
  await abrirFicha(page, "tarefa apagada às pressas");
  await page.route("**/v1/tasks/*", async (rota) => {
    if (rota.request().method() === "PATCH") await new Promise((r) => setTimeout(r, 700));
    await rota.continue();
  });
  await page.locator(".foco-olho").click();
  const edicao = page.waitForResponse((r) => r.request().method() === "PATCH");
  await page.keyboard.press("p");
  await page.keyboard.press("Backspace");
  expect((await edicao).status()).toBe(200);
  await expect(tarefa(page, "tarefa apagada às pressas")).toHaveCount(0);
  await expect(page.getByRole("status")).not.toContainText("não salvou");
  await desfazer(page).click();
  await expect(tarefa(page, "tarefa apagada às pressas")).toBeVisible();
});

test.describe("calendário", () => {
  test.use({ viewport: { width: 1440, height: 700 } });

  test("o mês começa no dia 1 e fica por cima dos botões (regressão)", async ({ page }) => {
    await capturar(page, "tarefa do calendário hoje 12h");
    await abrirFicha(page, "tarefa do calendário");
    await page.getByLabel("Quando").click();

    await expect(page.locator(".cal-topo")).toContainText("dezembro 2026");
    await expect(page.locator(".cal-dias button")).toHaveCount(31);
    await expect(page.locator(".cal-dias button.on")).toHaveText("18");
    await expect(page.getByLabel("31/12/2026")).toBeVisible();

    const dia = page.getByLabel("25/12/2026");
    const porCima = await dia.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return !!document.elementFromPoint(r.x + 4, r.y + 4)?.closest(".calendario");
    });
    expect(porCima).toBe(true);
    await dia.click();
    await expect(page.locator(".calendario")).toHaveCount(0);
    await expect(page.getByRole("status")).toContainText("sex 25 · 12:00");
    await desfazer(page).click();
    await expect(page.locator('[data-dias="0"]')).toHaveClass(/\bon\b/);
  });
});
