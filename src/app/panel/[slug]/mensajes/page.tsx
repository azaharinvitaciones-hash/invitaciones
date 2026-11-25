import { loadPanel } from "@/lib/panel/context";
import { listWall } from "@/lib/panel/repo";
import { withUser } from "@/lib/db";
import { getMessages } from "@/i18n";
import { WallToggle } from "@/components/panel/wall-toggle";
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
      <div>
        <h2 className="font-heading text-3xl">{t.title}</h2>
        <p className="text-muted-foreground">{t.subtitle}</p>
      </div>
      {!wall.length ? (
        <p className="rounded-2xl border border-dashed p-8 text-center text-muted-foreground">{t.empty}</p>
      ) : (
        <ul className="columns-1 gap-4 sm:columns-2">
          {wall.map((m) => (
            <li key={m.group_id} className={cn("mb-4 break-inside-avoid rounded-3xl border bg-card p-5", m.hidden && "opacity-50")}>
              <p className="font-heading text-xl leading-snug">“{m.message}”</p>
              <div className="mt-3 flex items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">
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
