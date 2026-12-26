import { expect, test, type Page } from "@playwright/test";

const tema = (pagina: Page) => pagina.locator("html");
const fundo = (pagina: Page) => pagina.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
const botao = (pagina: Page) => pagina.getByRole("button", { name: /^Aparência/ });

async function entrar(pagina: Page): Promise<void> {
  await pagina.goto("/");
  await pagina.getByLabel("Token").fill("token-e2e");
  await pagina.keyboard.press("Enter");
  await expect(pagina.locator(".t-inicio")).toBeVisible({ timeout: 15_000 });
}

test("a aparência segue o sistema, mesmo com a página aberta", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await expect(tema(page)).toHaveAttribute("data-tema", "escuro");
  await expect.poll(() => fundo(page)).toBe("rgb(21, 21, 19)");
  await entrar(page);
  await expect(botao(page)).toHaveText("Auto");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(tema(page)).toHaveAttribute("data-tema", "claro");
  await expect.poll(() => fundo(page)).toBe("rgb(231, 228, 222)");
});

test("o botão fixa a aparência, a escolha fica guardada e depois volta ao automático", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await entrar(page);
  await botao(page).click();
  await expect(tema(page)).toHaveAttribute("data-tema", "escuro");
  await expect(botao(page)).toHaveText("Escuro");
  await page.reload();
  await expect(tema(page)).toHaveAttribute("data-tema", "escuro");
  await botao(page).click();
  await expect(tema(page)).toHaveAttribute("data-tema", "claro");
  await botao(page).click();
  await expect(botao(page)).toHaveText("Auto");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(tema(page)).toHaveAttribute("data-tema", "escuro");
});
