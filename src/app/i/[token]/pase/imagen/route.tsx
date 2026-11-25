import { ImageResponse } from "next/og";
import { getMessages } from "@/i18n";
import { getInvitation } from "@/lib/invitation/data";
import { passQrDataUrl } from "@/lib/invitation/qr";
import { ogFonts } from "@/lib/og/fonts";
import { formatLongDate, formatTime } from "@/invitation/format";
import { getPalette, getTemplate } from "@/invitation/templates/registry";
import { coupleTitle } from "@/invitation/types";

/** Pase como imagen vertical para guardar en la galería del celular. */
export async function GET(_req: Request, ctx: RouteContext<"/i/[token]/pase/imagen">) {
  const { token } = await ctx.params;
  const inv = await getInvitation(token);
  if (!inv || inv.closed || !inv.pass_code) return new Response("No encontrado", { status: 404 });

  const t = getMessages().invitation.pass;
  const tpl = getTemplate(inv.wedding.template_code);
  const p = getPalette(tpl, inv.wedding.palette_key);
  const isJardin = tpl.code === "jardin-botanico";
  const [qr, fonts] = await Promise.all([passQrDataUrl(inv.pass_code, p.ink), ogFonts()]);
  const w = inv.wedding;
  const date = `${formatLongDate(w.event_at, w.timezone)} · ${formatTime(w.event_at, w.timezone)}`;

  const image = new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: p.bg }}>
        <div
          style={{
            width: 900,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            padding: "80px 60px",
            background: p.paper,
            border: `3px solid ${p.accent}`,
            borderRadius: 60,
            color: p.ink,
          }}
        >
          <div style={{ fontFamily: "Cormorant", fontSize: 34, letterSpacing: 14, color: p.muted, textTransform: "uppercase" }}>{t.title}</div>
          <div
            style={{
              fontFamily: isJardin ? "Playfair" : "Pinyon",
              fontStyle: isJardin ? "italic" : "normal",
              fontSize: 110,
              marginTop: 30,
              textAlign: "center",
              lineHeight: 1.15,
            }}
          >
            {coupleTitle(w)}
          </div>
          <div style={{ fontFamily: "Cormorant", fontSize: 36, color: p.muted, marginTop: 16, textAlign: "center" }}>{date}</div>
          <div style={{ width: 200, height: 2, background: p.accent, marginTop: 50 }} />
          <div style={{ fontFamily: "Cormorant", fontSize: 64, marginTop: 50 }}>{inv.group.display_name}</div>
          <div style={{ fontFamily: "Cormorant", fontSize: 36, letterSpacing: 6, marginTop: 12, textTransform: "uppercase" }}>
            {t.admits(inv.rsvp.attending_count)}
          </div>
          {inv.group.table_name && (
            <div style={{ fontFamily: "Cormorant", fontSize: 34, color: p.muted, marginTop: 8 }}>{`${t.table}: ${inv.group.table_name}`}</div>
          )}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt="" width={520} height={520} style={{ marginTop: 50, borderRadius: 24 }} />
          <div style={{ fontFamily: "Cormorant", fontSize: 32, color: p.muted, marginTop: 30 }}>{t.showAtEntrance}</div>
        </div>
      </div>
    ),
    { width: 1080, height: 1920, fonts },
  );
  image.headers.set("Cache-Control", "private, no-store");
  image.headers.set("Content-Disposition", `inline; filename="pase-${w.slug}.png"`);
  return image;
}
