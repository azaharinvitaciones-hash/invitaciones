import QRCode from "qrcode";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { AdminAlbum } from "@/components/admin/album-admin";
import { requireStaff } from "@/lib/auth/session";
import { withUser } from "@/lib/db";
import { siteUrl } from "@/lib/env";
import { loadAlbum } from "@/lib/panel/album";

// Depende de la sesión: siempre por request.
export const instant = false;

export default async function AdminAlbumPage({ params }: PageProps<"/admin/bodas/[id]/album">) {
  const { id } = await params;
  const user = await requireStaff();
  const d = await withUser(user.id, async (tx) => ({
    w: (await tx.query<{ album_code: string; features: Record<string, unknown>; title: string }>(
      `select album_code, features, coalesce(display_title, partner_1_name) as title from public.weddings where id = $1`,
      [id],
    ))[0]!,
    photos: await loadAlbum(tx, id),
  }));
  const url = `${siteUrl}/album/${d.w.album_code}`;
  const qr = await QRCode.toString(url, { type: "svg", margin: 1 });
  const enabled = d.w.features.photo_album === true;
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-heading text-2xl leading-tight font-medium">Álbum de invitados · {d.photos.length} fotos</h2>
          {d.photos.length > 0 && (
            <Button asChild variant="outline" size="sm">
              <a href={`/api/bodas/${id}/album.zip`}>Descargar .zip</a>
            </Button>
          )}
        </div>
        {!enabled && <p className="rounded-lg bg-muted p-3 text-sm">El álbum QR está en Concierge o como complemento.</p>}
        <AdminAlbum weddingId={id} photos={d.photos} />
      </div>
      <Card>
        <CardContent className="space-y-3 py-5 text-center">
          <p className="font-medium">Tarjeta para las mesas</p>
          <div className="rounded-xl border p-4">
            <p className="text-xs tracking-[0.3em] uppercase">Comparte tus fotos</p>
            <p className="font-heading text-2xl">{d.w.title}</p>
            <div className="mx-auto my-3 w-40" role="img" aria-label="QR del álbum" dangerouslySetInnerHTML={{ __html: qr }} />
            <p className="text-xs">Escanea el código con la cámara de tu celular</p>
          </div>
          <code className="block break-all rounded bg-muted p-2 text-xs">{url}</code>
        </CardContent>
      </Card>
    </div>
  );
}
