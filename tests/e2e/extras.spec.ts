import { deflateSync } from "node:zlib";
import { expect, test, type Page } from "@playwright/test";

const ADMIN = "aaaaaaaa-0000-4000-8000-000000000001";
const MARIANA = "aaaaaaaa-0000-4000-8000-000000000005";
const WEDDING_A = "11111111-1111-4111-8111-111111111111";
const WEDDING_B = "22222222-2222-4222-8222-222222222222";

async function as(page: Page, user: string) {
  await page.context().addCookies([{ name: "dev_user", value: user, url: "http://localhost:3000" }]);
}

/** PNG válido generado al vuelo (para subir al álbum sin archivos externos). */
function png(w: number, h: number): Buffer {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (buf: Buffer) => {
    let c = 0xffffffff;
    for (const b of buf) c = crcTable[(c ^ b) & 0xff]! ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer) => {
    const t = Buffer.from(type);
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const c = Buffer.alloc(4);
    c.writeUInt32BE(crc(Buffer.concat([t, data])));
    return Buffer.concat([len, t, data, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr.set([8, 2, 0, 0, 0], 8);
  const raw = Buffer.concat(Array.from({ length: h }, () => Buffer.concat([Buffer.from([0]), Buffer.alloc(w * 3, 180)])));
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

test("check-in: PIN, buscar por nombre y registrar llegadas sin pasar los cupos", async ({ page }) => {
  await as(page, ADMIN);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`/admin/bodas/${WEDDING_A}/checkin`);
  const url = (await page.locator("code").first().textContent())!;
  const ctx = await page.context().browser()!.newContext({ viewport: { width: 390, height: 844 }, permissions: [] });
  const staff = await ctx.newPage();
  await staff.goto(url);
  await staff.getByLabel("PIN").fill("0000");
  await staff.getByRole("button", { name: "Entrar" }).click();
  await expect(staff.getByText("PIN incorrecto.")).toBeVisible();
  await staff.getByLabel("PIN").fill("1234");
  await staff.getByRole("button", { name: "Entrar" }).click();
  await expect(staff.getByText(/de \d+ personas han llegado/)).toBeVisible();
  await staff.getByLabel("Buscar por nombre").fill("Abuela");
  await staff.getByRole("button", { name: "⌕" }).click();
  await staff.getByRole("button", { name: /Abuela Teresa/ }).click();
  await expect(staff.getByText("Confirmó 1 persona")).toBeVisible();
  const register = staff.getByRole("button", { name: /Registrar llegada/ });
  if (await register.isVisible()) {
    await register.click();
    await expect(staff.getByText("Llegada registrada")).toBeVisible();
  }
  await staff.getByRole("button", { name: "Escanear otro" }).click();
  await staff.getByLabel("Buscar por nombre").fill("Abuela");
  await staff.getByRole("button", { name: "⌕" }).click();
  await staff.getByRole("button", { name: /Abuela Teresa/ }).click();
  await expect(staff.getByText("Ya llegaron todas las personas de este pase.")).toBeVisible();
  await ctx.close();
});

test("álbum: un invitado sube una foto con el QR y la pareja la ve y descarga", async ({ page, browser }) => {
  await as(page, ADMIN);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`/admin/bodas/${WEDDING_B}/album`);
  const albumUrl = (await page.locator("code").first().textContent())!;
  const guestCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const guest = await guestCtx.newPage();
  await guest.goto(albumUrl);
  await guest.getByLabel("Tu nombre (opcional)").fill("Tía Lupita");
  await guest.locator("input[type=file]").setInputFiles({ name: "foto.png", mimeType: "image/png", buffer: png(64, 48) });
  await expect(guest.getByText(/Tu foto ya está en el álbum/)).toBeVisible({ timeout: 15000 });
  await guestCtx.close();

  const coupleCtx = await browser.newContext();
  await coupleCtx.addCookies([{ name: "dev_user", value: MARIANA, url: "http://localhost:3000" }]);
  const couple = await coupleCtx.newPage();
  await couple.goto("/panel/mariana-y-diego/album");
  await expect(couple.getByRole("img", { name: "Foto de Tía Lupita" }).first()).toBeVisible();
  const zip = await couple.request.get(`/api/bodas/${WEDDING_B}/album.zip`);
  expect(zip.status()).toBe(200);
  expect((await zip.body()).subarray(0, 2).toString()).toBe("PK");
  await coupleCtx.close();
});

test("segundo idioma: el grupo en inglés ve la invitación en inglés y puede cambiar a español", async ({ page }) => {
  await page.goto("/dev");
  const href = await page.getByRole("link", { name: "Rodrigo Salinas", exact: true }).getAttribute("href");
  await page.goto(href!);
  await page.getByRole("button", { name: /Open the invitation/ }).click();
  await expect(page.getByRole("heading", { name: "Will you join us?" })).toBeVisible();
  await expect(page.getByText("Among bougainvillea and jacarandas")).toBeVisible();
  await page.getByRole("link", { name: "ES" }).click();
  await page.getByRole("button", { name: /Abrir la invitación/ }).click();
  await expect(page.getByRole("heading", { name: "¿Nos acompañas?" })).toBeVisible();
});

test("páginas del admin de la fase 6 cargan", async ({ page }) => {
  await as(page, ADMIN);
  await page.setViewportSize({ width: 1280, height: 900 });
  for (const [path, text] of [
    ["/admin/metricas", "Bodas por estado"],
    ["/admin/planes", "Paquetes y precios"],
    ["/admin/plantillas", "Plantillas"],
    ["/admin/paises", "Países"],
    ["/admin/auditoria", "Auditoría"],
    [`/admin/bodas/${WEDDING_B}/mesas`, "Asignar invitados"],
    [`/admin/bodas/${WEDDING_A}/auditoria`, "Todo"],
  ] as const) {
    const res = await page.goto(path);
    expect(res?.status(), path).toBe(200);
    await expect(page.getByText(text).first(), path).toBeVisible();
  }
});
