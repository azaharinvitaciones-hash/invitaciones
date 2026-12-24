import { expect, test, type Browser, type Page } from "@playwright/test";

const VALENTINA = "aaaaaaaa-0000-4000-8000-000000000003";

async function coupleSession(browser: Browser): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addCookies([{ name: "dev_user", value: VALENTINA, url: "http://localhost:3000" }]);
  return ctx.newPage();
}

test("la pareja ve una confirmación nueva en menos de 3 s, sin recargar", async ({ browser, page }) => {
  // 1) Panel de la pareja abierto
  const couple = await coupleSession(browser);
  await couple.goto("/panel/valentina-y-andres");
  const counter = couple.getByTestId("people-confirmed");
  await expect(counter).toBeVisible();
  const before = Number((await counter.textContent())!.trim().split(/\s+/)[0]);

  // 2) Un invitado confirma desde su celular (otra sesión)
  await page.goto("/dev");
  const href = await page.getByRole("link", { name: "Familia Arango", exact: true }).getAttribute("href");
  await page.goto(href!);
  await page.getByRole("button", { name: /Abrir la invitación/ }).click();
  await page.locator("#rsvp").scrollIntoViewIfNeeded();
  // El formulario carga en diferido al abrir el sobre: esperar el formulario o el resumen.
  const edit = page.getByRole("button", { name: "Modificar mi respuesta" });
  await expect(page.getByRole("radio", { name: /Sí, asistir/ }).or(edit)).toBeVisible();
  if (await edit.isVisible()) await edit.click();
  await page.getByRole("radio", { name: "Sí, asistiremos" }).click();
  const names = page.getByLabel("Nombre y apellido");
  const current = await names.count();
  const target = current === 4 ? 3 : 4; // garantizar un cambio aunque la prueba se repita
  while ((await names.count()) < target) await page.getByRole("button", { name: "Una persona más" }).click();
  while ((await names.count()) > target) await page.getByRole("button", { name: "Una persona menos" }).click();
  for (let i = 0; i < target; i++) await names.nth(i).fill(`Arango ${i + 1}`);
  await page.getByRole("button", { name: "Enviar respuesta" }).click();
  await expect(page.getByText("¡Gracias por confirmar!")).toBeVisible();
  const t0 = Date.now();

  // 3) El panel se actualiza solo
  await expect(counter).not.toHaveText(new RegExp(`^${before}\\b`), { timeout: 3000 });
  expect(Date.now() - t0).toBeLessThan(3000);
});

test("la pareja descarga la lista final en Excel y PDF", async ({ browser }) => {
  const couple = await coupleSession(browser);
  await couple.goto("/panel/valentina-y-andres/lista-final");
  const xlsx = await couple.request.get(await couple.getByRole("link", { name: "Descargar Excel" }).getAttribute("href").then((h) => h!));
  expect(xlsx.status()).toBe(200);
  expect(xlsx.headers()["content-type"]).toContain("spreadsheetml");
  const pdf = await couple.request.get(await couple.getByRole("link", { name: "Descargar PDF" }).getAttribute("href").then((h) => h!));
  expect(pdf.status()).toBe(200);
  expect((await pdf.body()).subarray(0, 4).toString()).toBe("%PDF");
});

test("la pareja no puede abrir el panel de otra boda", async ({ browser }) => {
  const couple = await coupleSession(browser);
  const res = await couple.goto("/panel/mariana-y-diego");
  await expect(couple.getByRole("heading", { name: "No encontramos esta página" })).toBeVisible();
  // El 404 se muestra dentro del streaming del layout (estado HTTP 200); lo importante: ningún dato ajeno.
  expect(res?.ok()).toBe(true);
  await expect(couple.getByText(/Mariana|Diego/)).toHaveCount(0);
});

test("la música de la vista previa se detiene al cambiar de página en el panel", async ({ browser }) => {
  const couple = await coupleSession(browser);
  await couple.goto("/panel/valentina-y-andres/invitacion");
  const preview = couple.frameLocator('iframe[src^="/vista-previa/"]');
  // Centrado: la barra fija de abajo no debe tapar el sobre.
  await couple.locator('iframe[src^="/vista-previa/"]').evaluate((f) => f.scrollIntoView({ block: "center" }));
  await preview.getByRole("button", { name: /Abrir la invitación/ }).click();
  await expect(preview.getByRole("button", { name: "Silenciar música" })).toBeVisible();

  // Se guarda el audio: Next oculta la página al navegar, no la desmonta.
  const audio = await preview.locator("audio").elementHandle();
  expect(await audio!.evaluate((a) => (a as HTMLAudioElement).paused)).toBe(false);
  await couple.locator('a[href="/panel/valentina-y-andres/invitados"]:visible').first().click();
  await expect(couple).toHaveURL(/\/invitados$/);
  await expect.poll(() => audio!.evaluate((a) => (a as HTMLAudioElement).paused)).toBe(true);

  // Al volver, el botón refleja que está en pausa.
  await couple.goBack();
  await expect(preview.getByRole("button", { name: "Activar música" })).toBeVisible();
});
