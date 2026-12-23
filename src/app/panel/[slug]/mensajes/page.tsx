import { loadPanel } from "@/lib/panel/context";
import { listWall } from "@/lib/panel/repo";
import { withUser } from "@/lib/db";
import { getMessages } from "@/i18n";
import { WallToggle } from "@/components/panel/wall-toggle";
import { PanelEmpty, PanelPageHeader } from "@/components/panel/page-header";
import { cn } from "@/lib/utils";

// Depende de la sesión: siempre por request.
export const instant = false;

export default async function WallPage({ params }: PageProps<"/panel/[slug]/mensajes">) {
  const { slug } = await params;
  const { user, wedding } = await loadPanel(slug);
  const wall = await withUser(user.id, (tx) => listWall(tx, wedding.id));
  const t = getMessages().panel.wall;
  return (
    <section className="space-y-4">
      <PanelPageHeader title={t.title} description={t.subtitle} />
      {!wall.length ? (
        <PanelEmpty>{t.empty}</PanelEmpty>
      ) : (
        <ul className="columns-1 gap-3 sm:columns-2 lg:columns-3">
          {wall.map((m) => (
            <li key={m.group_id} className={cn("mb-3 break-inside-avoid rounded-lg border bg-card px-5 pt-5 pb-3 transition-opacity", m.hidden && "opacity-55")}>
              <p className="font-heading text-xl leading-snug text-pretty">“{m.message}”</p>
              <div className="mt-2 flex items-center justify-between gap-2">
                <p className="min-w-0 truncate text-sm text-muted-foreground">
                  — {m.display_name}
                  {m.hidden ? ` · ${t.hidden}` : ""}
                </p>
                <WallToggle groupId={m.group_id} hidden={m.hidden} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
