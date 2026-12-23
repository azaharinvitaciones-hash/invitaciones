import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LockedFeature } from "@/components/panel/locked-feature";
import { CoupleAlbum } from "@/components/panel/album-gallery";
import { PanelEmpty, PanelPageHeader } from "@/components/panel/page-header";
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
  if (!has("photo_album"))
    return (
      <section className="space-y-4">
        <PanelPageHeader title={t.title} />
        <LockedFeature weddingId={wedding.id} feature="photo_album" planName={minPlanFor("photo_album")} />
      </section>
    );
  const photos = await withUser(user.id, (tx) => loadAlbum(tx, wedding.id));
  return (
    <section className="space-y-4">
      <PanelPageHeader
        title={t.title}
        description={photos.length > 0 ? t.count(photos.length) : undefined}
        action={
          photos.length > 0 && (
            <Button asChild className="min-h-11">
              <a href={`/api/bodas/${wedding.id}/album.zip`}>
                <Download aria-hidden />
                {t.download}
              </a>
            </Button>
          )
        }
      />
      {photos.length === 0 ? <PanelEmpty>{t.soon}</PanelEmpty> : <CoupleAlbum photos={photos} />}
    </section>
  );
}
