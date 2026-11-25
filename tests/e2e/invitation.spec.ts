import { expect, test, type Page } from "@playwright/test";

async function tokenFor(page: Page, groupName: string): Promise<string> {
  await page.goto("/dev");
  const href = await page.getByRole("link", { name: groupName, exact: true }).getAttribute("href");
  expect(href).toBeTruthy();
  return href!;
}

async function openEnvelope(page: Page, href: string) {
  await page.goto(href);
  await page.getByRole("button", { name: /Abrir la invitación/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 5000 });
}

test("un invitado confirma con 2 acompañantes y obtiene su pase", async ({ page }) => {
  const href = await tokenFor(page, "Familia Restrepo"); // 3 cupos
  await openEnvelope(page, href);
  await expect(page.getByText("Hemos reservado 3 lugares para ustedes")).toBeVisible();

  const rsvp = page.locator("#rsvp");
  await rsvp.scrollIntoViewIfNeeded();
  // El formulario carga en diferido al abrir el sobre: esperar el formulario o el resumen.
  const edit = page.getByRole("button", { name: "Modificar mi respuesta" });
  await expect(page.getByRole("radio", { name: /Sí, asistir/ }).or(edit)).toBeVisible();
  if (await edit.isVisible()) await edit.click();

  await page.getByRole("radio", { name: "Sí, asistiremos" }).click();
  const more = page.getByRole("button", { name: "Una persona más" });
  while ((await page.getByLabel("Nombre y apellido").count()) < 3) await more.click();
  await expect(more).toBeDisabled(); // no se puede pasar de los cupos

  const names = ["Luis Restrepo", "Marta Gil", "Juan Restrepo"];
  for (const [i, n] of names.entries()) await page.getByLabel("Nombre y apellido").nth(i).fill(n);
  await page.getByRole("button", { name: "Enviar respuesta" }).click();

  await expect(page.getByText("¡Gracias por confirmar!")).toBeVisible();
  await expect(page.getByText("Asistirán 3 personas")).toBeVisible();

  await page.getByRole("link", { name: "Ver mi pase" }).click();
  await expect(page.getByText("Admite 3 personas")).toBeVisible();
  await expect(page.getByRole("img", { name: /QR/ })).toBeVisible();
});

test("exige el nombre de cada persona", async ({ page }) => {
  const href = await tokenFor(page, "Familia Echeverri");
  await openEnvelope(page, href);
  await page.locator("#rsvp").scrollIntoViewIfNeeded();
  // El formulario carga en diferido al abrir el sobre: esperar el formulario o el resumen.
  const edit = page.getByRole("button", { name: "Modificar mi respuesta" });
  await expect(page.getByRole("radio", { name: /Sí, asistir/ }).or(edit)).toBeVisible();
  if (await edit.isVisible()) await edit.click();
  await page.getByRole("radio", { name: "Sí, asistiremos" }).click();
  await page.getByLabel("Nombre y apellido").first().fill("");
  await page.getByRole("button", { name: "Enviar respuesta" }).click();
  await expect(page.getByText("Escribe el nombre y apellido.")).toBeVisible();
});

test("un token inexistente responde 404", async ({ page }) => {
  const res = await page.goto("/i/token-que-no-existe-123456789");
  expect(res?.status()).toBe(404);
  await expect(page.getByText("No encontramos esta invitación")).toBeVisible();
});
