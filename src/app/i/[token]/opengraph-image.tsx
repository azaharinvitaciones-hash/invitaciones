import { ImageResponse } from "next/og";
import { getInvitation } from "@/lib/invitation/data";
import { ogFonts } from "@/lib/og/fonts";
import { formatDotDate } from "@/invitation/format";
import { getPalette, getTemplate } from "@/invitation/templates/registry";
import { coupleTitle, pickContent } from "@/invitation/types";
import { mediaUrl } from "@/invitation/media";
import { siteUrl } from "@/lib/env";

export const alt = "Invitación";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Vista previa en WhatsApp: nombres de la pareja, fecha y foto de portada si existe. */
export default async function Image({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [inv, fonts] = await Promise.all([getInvitation(token), ogFonts()]);

  const names = inv ? coupleTitle(inv.wedding) : "Invitación";
  const open = inv && !inv.closed ? inv : null;
  const tpl = getTemplate(open?.wedding.template_code);
  const p = getPalette(tpl, open?.wedding.palette_key);
  const isJardin = tpl.code === "jardin-botanico";
  const date = open ? formatDotDate(open.wedding.event_at, open.wedding.timezone) : "";
  const photoPath = open ? mediaUrl(pickContent(open).hero?.photo) : null;
  const photo = photoPath ? new URL(photoPath, siteUrl).toString() : null;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: p.bg, color: p.ink }}>
        {photo && (
          <img src={photo} alt="" width={480} height={630} style={{ width: 480, height: 630, objectFit: "cover" }} />
        )}
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            margin: 28,
            border: `2px solid ${p.accent}`,
            outline: `1px solid ${p.accent}`,
            outlineOffset: 10,
          }}
        >
          <div style={{ fontFamily: "Cormorant", fontSize: 26, letterSpacing: 12, color: p.muted, textTransform: "uppercase" }}>
            {open?.wedding.event_type === "quince" ? "Mis 15 años" : "Nos casamos"}
          </div>
          <div
            style={{
              fontFamily: isJardin ? "Playfair" : "Pinyon",
              fontStyle: isJardin ? "italic" : "normal",
              fontSize: photo ? 92 : 116,
              lineHeight: 1.15,
              marginTop: 24,
              textAlign: "center",
              maxWidth: photo ? 620 : 1000,
            }}
          >
            {names}
          </div>
          <div style={{ width: 160, height: 1, background: p.accent, marginTop: 28 }} />
          <div style={{ fontFamily: "Cormorant", fontSize: 40, letterSpacing: 10, marginTop: 24 }}>{date}</div>
        </div>
      </div>
    ),
    { ...size, fonts },
  );
}
