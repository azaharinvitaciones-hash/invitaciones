import { Button } from "@/components/ui/button";
import { LockedFeature } from "@/components/panel/locked-feature";
import { CoupleAlbum } from "@/components/panel/album-gallery";
import { loadPanel } from "@/lib/panel/context";
import { loadAlbum } from "@/lib/panel/album";
import { withUser } from "@/lib/db";
import { getMessages } from "@/i18n";

// Depende de la sesión: siempre por request.
export const instant = false;

export default async function AlbumPage({ params }: PageProps<"/panel/[slug]/album">) {
  const { slug } = await params;
  const { user, wedding, has, minPlanFor } = await loadPanel(slug);
  const t = getMessages().panel.album;
  if (!has("photo_album")) return <LockedFeature weddingId={wedding.id} feature="photo_album" planName={minPlanFor("photo_album")} />;
  const photos = await withUser(user.id, (tx) => loadAlbum(tx, wedding.id));
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-heading text-3xl leading-tight font-medium">{t.title}</h2>
          <p className="text-muted-foreground">
            {photos.length === 0 ? t.soon : photos.length === 1 ? "1 foto de tus invitados" : `${photos.length} fotos de tus invitados`}
          </p>
        </div>
        {photos.length > 0 && (
          <Button asChild className="min-h-11">
            <a href={`/api/bodas/${wedding.id}/album.zip`}>Descargar todas (.zip)</a>
          </Button>
        )}
      </div>
      <CoupleAlbum photos={photos} />
    </section>
  );
}
