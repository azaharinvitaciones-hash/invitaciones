/** WhatsApp Cloud API sin red: `fetch` siempre está reemplazado. Ninguna prueba envía mensajes. */
import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { salesLink } from "@/landing/whatsapp";
import { phoneDigits, toE164 } from "@/lib/phone";
import { parseDailyLimit, sendMode, whatsappConfig } from "./config";
import { describeMetaError } from "./errors";
import { MetaCloudProvider, templatePayload } from "./meta";
import { getProvider } from "./provider";
import { buttonFor, manualText, paramsFor } from "./templates";
import { parseWebhook, verifyChallenge, verifySignature, webhookShape } from "./webhook";
import { formatShortDate } from "@/invitation/format";

const fetchMock = vi.fn();
beforeEach(() => {
  fetchMock.mockReset().mockRejectedValue(new Error("red bloqueada en pruebas"));
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("WHATSAPP_MOCK_AUTOSTATUS", "0");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const TPL = {
  body_preview:
    "Hola {{1}}, {{2}} tienen el gusto de invitarte a su boda el {{3}}. En tu invitación encontrarás todos los detalles y podrás confirmar tu asistencia.",
  variables: ["nombre_grupo", "pareja", "fecha_boda"],
};
const VARS = {
  groupName: "Familia Pérez",
  coupleTitle: "Valentina & Andrés",
  eventDate: "14 de marzo de 2027",
  link: "https://invitacionesazahar.vercel.app/i/abc_-123",
  path: "i/abc_-123",
};

describe("teléfonos", () => {
  it("nunca supone el país: sin prefijo ni país elegido, se rechaza", () => {
    expect(toE164("300 123 4567")).toEqual({ ok: false, error: "invalid" });
    expect(toE164("+57 300 123 4567")).toMatchObject({ ok: true, e164: "+573001234567" });
  });
  it("usa el país elegido y respeta el prefijo si viene escrito", () => {
    expect(toE164("55 1234 5678", "MX")).toMatchObject({ e164: "+525512345678" });
    expect(toE164("+1 305 442 0123", "CO")).toMatchObject({ e164: "+13054420123" });
  });
  it("a Meta van solo dígitos", () => expect(phoneDigits("+57 300-123-4567")).toBe("573001234567"));
  it("el WhatsApp de ventas lleva el indicativo de Colombia", () => {
    expect(salesLink("Hola")).toBe("https://wa.me/573044926927?text=Hola");
  });
});

describe("contenido de la plantilla", () => {
  it("arma exactamente lo que espera Meta, con la ruta del botón sin / inicial", () => {
    const payload = templatePayload({
      to: "+573001234567",
      template: "invitacion_boda",
      language: "es",
      params: paramsFor(TPL.variables, VARS),
      button: buttonFor("ruta_invitacion", { ...VARS, path: "/i/abc_-123" }),
      ref: "msg-1",
    });
    expect(payload).toEqual({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: "573001234567",
      type: "template",
      template: {
        name: "invitacion_boda",
        language: { code: "es" },
        components: [
          {
            type: "body",
            parameters: [
              { type: "text", text: "Familia Pérez" },
              { type: "text", text: "Valentina & Andrés" },
              { type: "text", text: "14 de marzo de 2027" },
            ],
          },
          { type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: "i/abc_-123" }] },
        ],
      },
      biz_opaque_callback_data: "msg-1",
    });
  });
  it("la fecha sale en español y en la zona de la boda", () => {
    expect(formatShortDate("2027-03-15T02:00:00Z", "America/Bogota", "es")).toBe("14 de marzo de 2027");
  });
  it("a mano (wa.me) el enlace va en el texto, porque no hay botón", () => {
    expect(manualText(TPL, VARS)).toMatch(/confirmar tu asistencia\.\n\nhttps:\/\/invitacionesazahar\.vercel\.app\/i\/abc_-123$/);
  });
});

describe("modo de envío", () => {
  it("solo WHATSAPP_SEND_ENABLED=true con credenciales envía de verdad", () => {
    vi.stubEnv("WHATSAPP_ACCESS_TOKEN", "t");
    vi.stubEnv("WHATSAPP_PHONE_NUMBER_ID", "123");
    for (const v of ["", "false", "1", "sí"]) {
      vi.stubEnv("WHATSAPP_SEND_ENABLED", v);
      expect(sendMode()).toBe("simulated");
    }
    vi.stubEnv("WHATSAPP_SEND_ENABLED", "true");
    expect(sendMode()).toBe("live");
    vi.stubEnv("WHATSAPP_ACCESS_TOKEN", "");
    expect(sendMode()).toBe("misconfigured");
  });
  it("con los envíos apagados no se puede ni crear el cliente real, y simular no toca la red", async () => {
    vi.stubEnv("WHATSAPP_SEND_ENABLED", "false");
    await expect(getProvider("meta")).rejects.toThrow("WHATSAPP_DISABLED");
    const r = await (await getProvider("mock")).sendTemplate({ to: "+573001234567", template: "x", language: "es", params: [] });
    expect(r.ok).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("ignora comillas y espacios pegados por error en Vercel", () => {
    vi.stubEnv("WHATSAPP_PHONE_NUMBER_ID", ' "1550016081529012" ');
    vi.stubEnv("WHATSAPP_BUSINESS_ACCOUNT_ID", "'2635201220320385'");
    expect(whatsappConfig()).toMatchObject({ phoneNumberId: "1550016081529012", businessAccountId: "2635201220320385" });
  });
  it("un límite mal escrito no abre los envíos", () => {
    expect(parseDailyLimit("250")).toBe(250);
    expect(parseDailyLimit("0")).toBe(0);
    for (const v of [undefined, "", "muchos", "-1", "5.5"]) expect(parseDailyLimit(v)).toBe(5);
  });
});

describe("respuestas de Meta", () => {
  const provider = new MetaCloudProvider({ token: "secreto", phoneNumberId: "123", apiVersion: "v27.0" });
  const send = () => provider.sendTemplate({ to: "+573001234567", template: "invitacion_boda", language: "es", params: [] });
  const reply = (status: number, body: unknown) => fetchMock.mockResolvedValue(new Response(JSON.stringify(body), { status }));

  it("llama a la URL correcta y devuelve el ID", async () => {
    reply(200, { messages: [{ id: "wamid.1" }] });
    expect(await send()).toEqual({ ok: true, waId: "wamid.1" });
    expect(fetchMock.mock.calls[0]![0]).toBe("https://graph.facebook.com/v27.0/123/messages");
  });
  it("reintenta solo lo temporal; lo demás queda explicado en español", async () => {
    reply(400, { error: { code: 131056, message: "pair rate limit" } });
    expect(await send()).toMatchObject({ ok: false, retryable: true, uncertain: false });
    reply(404, { error: { code: 132001, message: "Template name does not exist" } });
    expect(await send()).toMatchObject({ ok: false, retryable: false, error: expect.stringContaining("no existe en Meta") });
    reply(400, { error: { code: 999999, message: "Something in English" } });
    const r = await send();
    expect(r.ok ? "" : r.error).toBe("WhatsApp rechazó el mensaje (código 999999).");
  });
  it("sin respuesta queda sin confirmar (no se reintenta); sin conexión sí", async () => {
    fetchMock.mockRejectedValue(new DOMException("timeout", "TimeoutError"));
    expect(await send()).toMatchObject({ ok: false, retryable: false, uncertain: true });
    fetchMock.mockResolvedValue(new Response("Bad gateway", { status: 502 }));
    expect(await send()).toMatchObject({ uncertain: true });
    fetchMock.mockRejectedValue(Object.assign(new TypeError("fetch failed"), { cause: { code: "ENOTFOUND" } }));
    expect(await send()).toMatchObject({ retryable: true, uncertain: false });
  });
  it("el límite por invitado de marketing no se reintenta solo", () => expect(describeMetaError(131049).retryable).toBe(false));
});

describe("webhook", () => {
  const secret = "app-secret";
  const sign = (b: string | Uint8Array) => "sha256=" + createHmac("sha256", secret).update(b).digest("hex");

  it("firma los bytes crudos: acentos y emojis incluidos; cualquier cambio la invalida", () => {
    const raw = new TextEncoder().encode('{"t":"¡Sí! 💍"}');
    expect(verifySignature(raw, sign(raw), secret)).toBe(true);
    expect(verifySignature(new TextEncoder().encode('{"t": "¡Sí! 💍"}'), sign(raw), secret)).toBe(false);
    expect(verifySignature(raw, sign(raw).slice(0, -2), secret)).toBe(false);
    expect(verifySignature(raw, sign(raw) + "zz", secret)).toBe(false);
  });
  it("verificación: exige modo y token, y sin token configurado rechaza todo", () => {
    const p = (o: Record<string, string>) => new URLSearchParams(o);
    const ok = { "hub.mode": "subscribe", "hub.verify_token": "vt", "hub.challenge": "42" };
    expect(verifyChallenge(p(ok), "vt")).toBe("42");
    expect(verifyChallenge(p({ ...ok, "hub.verify_token": "no" }), "vt")).toBeNull();
    expect(verifyChallenge(p({ ...ok, "hub.mode": "otro" }), "vt")).toBeNull();
    expect(verifyChallenge(p({ ...ok, "hub.verify_token": "" }), "")).toBeNull();
  });
  it("la ruta rechaza con 401 lo que no trae firma válida, antes de tocar la base", async () => {
    vi.stubEnv("META_APP_SECRET", secret);
    const { POST } = await import("@/app/api/webhooks/whatsapp/route");
    const req = (sig?: string) => new Request("http://x/api", { method: "POST", body: "{}", headers: sig ? { "x-hub-signature-256": sig } : {} });
    expect((await POST(req())).status).toBe(401);
    expect((await POST(req("sha256=" + "0".repeat(64)))).status).toBe(401);
    expect((await POST(req(sign("{}")))).status).toBe(200);
  });
  it("la forma del aviso lleva solo nombres de campos, nunca teléfonos ni textos", () => {
    const shape = webhookShape({
      object: "whatsapp_business_account",
      entry: [{ id: "9", changes: [{ field: "messages", value: { metadata: {}, messages: [{ id: "w", from: "573001234567", text: { body: "secreto" } }] } }] }],
    });
    expect(shape).toBe("object=whatsapp_business_account | campo=messages value=[messages,metadata] mensaje=[from,id,text]");
    expect(shape).not.toMatch(/573001234567|secreto/);
    expect(webhookShape(null)).toBe("object=?");
  });
  it("formato BSUID: sin «from», toma el teléfono del contacto o se queda solo con el BSUID", () => {
    const value = (msg: object, contacts?: object[]) => ({ entry: [{ changes: [{ value: { contacts, messages: [{ id: "w", timestamp: "1800000000", type: "text", text: { body: "hola" }, ...msg }] } }] }] });
    expect(parseWebhook(value({ from_user_id: "CO.1" }, [{ user_id: "CO.1", wa_id: "573001234567" }])).inbound[0]).toMatchObject({ phone: "+573001234567", userId: "CO.1" });
    expect(parseWebhook(value({ from_user_id: "CO.1" }, [{ user_id: "CO.1" }])).inbound[0]).toMatchObject({ phone: null, userId: "CO.1" });
    expect(parseWebhook(value({ from: "573001234567", from_user_id: "CO.1" })).inbound[0]).toMatchObject({ phone: "+573001234567", userId: "CO.1" });
    expect(parseWebhook(value({})).inbound).toHaveLength(0);
    const st = parseWebhook({ entry: [{ changes: [{ value: { statuses: [{ id: "x", status: "sent", timestamp: "1", recipient_id: "573001234567", recipient_user_id: "CO.1" }] } }] }] });
    expect(st.statuses[0]).toMatchObject({ recipientPhone: "+573001234567", recipientUserId: "CO.1" });
  });
  it("ignora los eventos de otro número o cuenta y tolera basura", () => {
    const payload = (id: string, number: string) => ({
      entry: [{ id, changes: [{ value: { metadata: { phone_number_id: number }, statuses: [{ id: "w", status: "sent", timestamp: "1800000000", biz_opaque_callback_data: "ref" }] } }] }],
    });
    const own = { phoneNumberId: "1", businessAccountId: "9" };
    expect(parseWebhook(payload("9", "1"), own).statuses).toMatchObject([{ waId: "w", ref: "ref" }]);
    expect(parseWebhook(payload("9", "2"), own).statuses).toHaveLength(0);
    expect(parseWebhook(payload("8", "1"), own).statuses).toHaveLength(0);
    expect(parseWebhook(payload("9", "2"), own).ignored).toEqual([{ account: "9", number: "2" }]);
    for (const x of [null, {}, { entry: "x" }, { entry: [{}] }]) expect(parseWebhook(x)).toEqual({ statuses: [], inbound: [], ignored: [] });
  });
});
