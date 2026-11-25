import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { paramsFor, renderTemplate, waMeLink } from "./templates";
import { parseWebhook, verifySignature } from "./webhook";

describe("plantillas", () => {
  it("llena los parámetros en el orden de la plantilla", () => {
    const params = paramsFor(["nombre_grupo", "pareja", "fecha_limite", "enlace"], {
      groupName: "Familia Pérez",
      coupleTitle: "Valentina & Andrés",
      deadline: "31 de marzo",
      link: "https://x.co/i/abc",
    });
    expect(params).toEqual(["Familia Pérez", "Valentina & Andrés", "31 de marzo", "https://x.co/i/abc"]);
    expect(renderTemplate("Hola {{1}}, {{2}} esperan tu respuesta antes del {{3}}: {{4}}", params)).toBe(
      "Hola Familia Pérez, Valentina & Andrés esperan tu respuesta antes del 31 de marzo: https://x.co/i/abc",
    );
  });

  it("arma el enlace wa.me sin + ni espacios y con texto codificado", () => {
    expect(waMeLink("+57 300 123 4567", "Hola & bienvenidos")).toBe("https://wa.me/573001234567?text=Hola%20%26%20bienvenidos");
  });
});

describe("webhook de Meta", () => {
  const secret = "s3cr3t";
  const body = JSON.stringify({ entry: [] });
  const sig = "sha256=" + createHmac("sha256", secret).update(body).digest("hex");

  it("acepta la firma correcta y rechaza la alterada", () => {
    expect(verifySignature(body, sig, secret)).toBe(true);
    expect(verifySignature(body + " ", sig, secret)).toBe(false);
    expect(verifySignature(body, "sha256=deadbeef", secret)).toBe(false);
    expect(verifySignature(body, null, secret)).toBe(false);
    expect(verifySignature(body, sig, "")).toBe(false);
  });

  it("extrae estados y mensajes entrantes", () => {
    const r = parseWebhook({
      entry: [
        {
          changes: [
            {
              value: {
                statuses: [
                  { id: "wamid.1", status: "read", timestamp: "1800000000" },
                  { id: "wamid.2", status: "failed", timestamp: "1800000001", errors: [{ code: 131026, title: "Message undeliverable" }] },
                ],
                messages: [{ id: "wamid.in", from: "573005550005", timestamp: "1800000002", type: "text", text: { body: "¡Ahí estaremos!" } }],
              },
            },
          ],
        },
      ],
    });
    expect(r.statuses.map((s) => s.status)).toEqual(["read", "failed"]);
    expect(r.statuses[1]).toMatchObject({ errorCode: "131026", errorDetail: "Message undeliverable" });
    expect(r.inbound[0]).toMatchObject({ phone: "+573005550005", waId: "wamid.in", body: "¡Ahí estaremos!" });
  });
});
