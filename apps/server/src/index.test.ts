import { SELF } from "cloudflare:test";
import { expect, it } from "vitest";

it("responde na raiz", async () => {
  const resposta = await SELF.fetch("http://anota.local/");

  expect(resposta.status).toBe(200);
  expect(await resposta.text()).toBe("anota");
});
