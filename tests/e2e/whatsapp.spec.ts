import { createHmac } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

const ADMIN = "aaaaaaaa-0000-4000-8000-000000000001";
const WEDDING_A = "11111111-1111-4111-8111-111111111111";
const SECRET = "dev-app-secret"; // META_APP_SECRET del servidor de pruebas (playwright.config.ts)

async function asAdmin(page: Page) {
  await page.context().addCookies([{ name: "dev_user", value: ADMIN, url: "http://localhost:3000" }]);
}

const sign = (body: string) => "sha256=" + createHmac("sha256", SECRET).update(body).digest("hex");

test("el admin envía invitaciones y ve los estados avanzar solos", async ({ page }) => {
  const name = `Familia Envío ${Date.now().toString(36)}`;
  await asAdmin(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  // Dejar dos grupos "sin enviar"
  await page.goto(`/admin/bodas/${WEDDING_A}/invitados`);
  await page.getByRole("button", { name: "Agregar grupo" }).click();
  await page.getByLabel("Nombre visible").fill(name);
  await page.getByLabel("Teléfono (WhatsApp)").fill(`310 ${String(Date.now()).slice(-7)}`);
  await page.getByLabel("Cupos").fill("2");
  await page.getByLabel(/aceptó recibir mensajes/).check();
  await page.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByText("Grupo guardado")).toBeVisible();

  await page.goto(`/admin/bodas/${WEDDING_A}/envios`);
  await expect(page.getByText(/Modo de prueba/)).toBeVisible();
  await page.getByRole("tab", { name: /Sin enviar/ }).click();
  await page.getByRole("checkbox", { name }).check();
  await page.getByRole("button", { name: "Enviar a 1 grupo" }).last().click();
  await expect(page.getByRole("dialog").getByText("Se enviará a 1 grupo.")).toBeVisible();
  await page.getByRole("button", { name: "Sí, enviar" }).click();
  await expect(page.getByText("1 en cola")).toBeVisible();
  const row = page.getByRole("row", { name: new RegExp(name) });
  await page.getByRole("tab", { name: /Todos/ }).click();
  await expect(row.getByText(/Enviado|Entregado|Leído/)).toBeVisible({ timeout: 5000 });
  await expect(row.getByText("Leído")).toBeVisible({ timeout: 10000 }); // el proveedor simulado marca entregado → leído
});

test("plan B: enlace wa.me con el texto listo y marcar como enviado", async ({ page }) => {
  await asAdmin(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`/admin/bodas/${WEDDING_A}/envios`);
  await page.getByRole("tab", { name: /Sin respuesta/ }).click();
  await page.getByRole("checkbox", { name: "Familia Ortiz" }).check();
  await page.getByRole("button", { name: "Plan B: enlaces wa.me" }).last().click();
  const link = page.getByRole("link", { name: "Abrir WhatsApp" });
  const href = await link.getAttribute("href");
  expect(href).toMatch(/^https:\/\/wa\.me\/57300555\d{4}\?text=/);
  expect(decodeURIComponent(href!.split("text=")[1]!)).toContain("Familia Ortiz");
  await page.getByRole("button", { name: "Marcar enviado" }).click();
  await expect(page.getByText("Marcado como enviado")).toBeVisible();
});

test("webhook: verifica el token, rechaza firmas falsas y procesa estados y mensajes", async ({ request, page }) => {
  const verify = await request.get("/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=dev-verify-token&hub.challenge=12345");
  expect(await verify.text()).toBe("12345");
  expect((await request.get("/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=otro&hub.challenge=1")).status()).toBe(403);

  const body = JSON.stringify({
    entry: [{ changes: [{ value: { messages: [{ id: `wamid.e2e.${Date.now()}`, from: "573005550030", timestamp: String(Math.floor(Date.now() / 1000)), type: "text", text: { body: "¿A qué hora es la ceremonia?" } }] } }] }],
  });
  const forged = await request.post("/api/webhooks/whatsapp", { data: body, headers: { "content-type": "application/json", "x-hub-signature-256": "sha256=00" } });
  expect(forged.status()).toBe(401);
  const ok = await request.post("/api/webhooks/whatsapp", { data: body, headers: { "content-type": "application/json", "x-hub-signature-256": sign(body) } });
  expect(ok.status()).toBe(200);

  await asAdmin(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`/admin/bodas/${WEDDING_A}/bandeja`);
  await expect(page.getByRole("button", { name: /Familia Ortiz/ })).toBeVisible();
  await expect(page.getByText("¿A qué hora es la ceremonia?").last()).toBeVisible();
  // Respuesta rápida dentro de la ventana de 24 h
  await page.getByRole("button", { name: "Gracias", exact: true }).click();
  await page.getByRole("button", { name: "Enviar", exact: true }).click();
  await expect(page.getByText(/Se lo contamos a los novios/).last()).toBeVisible();
});

test("la palabra BAJA da de baja al invitado", async ({ request, page }) => {
  const body = JSON.stringify({
    entry: [{ changes: [{ value: { messages: [{ id: `wamid.baja.${Date.now()}`, from: "573005550038", timestamp: String(Math.floor(Date.now() / 1000)), type: "text", text: { body: "BAJA" } }] } }] }],
  });
  expect((await request.post("/api/webhooks/whatsapp", { data: body, headers: { "content-type": "application/json", "x-hub-signature-256": sign(body) } })).status()).toBe(200);
  await asAdmin(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`/admin/bodas/${WEDDING_A}/envios`);
  await page.getByRole("tab", { name: /Todos/ }).click();
  await expect(page.getByRole("row", { name: /Familia Echeverri/ }).getByText("Dado de baja")).toBeVisible();
});
