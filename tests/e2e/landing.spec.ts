import { expect, test } from "@playwright/test";

test("landing: estructura completa y llamados a WhatsApp", async ({ page }) => {
  const res = await page.goto("/");
  expect(res?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Tu invitación hecha por nosotros");
  for (const h of ["Mandar la invitación es lo fácil.", "¿Cuánto te cuesta un «ahí estaremos»?", "Así la recibe tu invitado.", "Tú eliges el estilo.", "Elige cuánto quieres delegar", "Nuestro compromiso contigo", "Preguntas frecuentes", "¿Cuándo es tu boda?"]) {
    await expect(page.getByRole("heading", { name: new RegExp(h.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")) }).first()).toBeVisible();
  }
  const cta = page.getByRole("link", { name: "Quiero ver nuestra demo" });
  expect(await cta.getAttribute("href")).toMatch(/^https:\/\/wa\.me\/\d*\?text=/);
  // 6 estilos programados
  await expect(page.locator("#estilos li")).toHaveCount(6);
  // Sin testimonios inventados
  await expect(page.getByRole("heading", { name: "Lo que dicen las parejas" })).toHaveCount(0);
  // indexable
  expect(await page.locator('meta[name="robots"]').getAttribute("content")).toContain("index");
});

test("calculadora y herramienta de fechas", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Invitados en tu lista").fill("200");
  await page.getByLabel("Costo por persona del banquete (USD)").fill("50");
  await expect(page.getByText("lugares en duda").locator("..")).toContainText("20"); // 10 % de 200
  await expect(page.getByText(/^US\$1[.,]?000$/)).toBeVisible(); // 20 lugares × US$50

  const inTwoMonths = new Date(Date.now() + 60 * 86_400_000).toISOString().slice(0, 10);
  await page.getByLabel("Fecha de la boda").fill(inTwoMonths);
  await expect(page.getByText(/pide la entrega express/)).toBeVisible();
});

test("la muestra de la invitación simula el RSVP sin enviar nada", async ({ page }) => {
  await page.goto("/muestra/noche-dorada");
  await page.getByRole("button", { name: /Abrir la invitación/ }).click();
  await page.locator("#rsvp").scrollIntoViewIfNeeded();
  await page.getByRole("radio", { name: "Sí, asistiremos" }).click();
  await page.getByLabel("Nombre y apellido").first().fill("Persona de prueba");
  await page.getByRole("button", { name: "Enviar respuesta" }).click();
  await expect(page.getByText("¡Gracias por confirmar!")).toBeVisible();
});

test("robots y sitemap", async ({ request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /i/");
  expect(robots).toContain("Disallow: /panel");
  expect((await request.get("/sitemap.xml")).status()).toBe(200);
  expect((await request.get("/privacidad")).status()).toBe(200);
  expect((await request.get("/terminos")).status()).toBe(200);
});
