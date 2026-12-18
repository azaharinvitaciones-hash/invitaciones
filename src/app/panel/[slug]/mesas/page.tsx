import { Card, CardContent } from "@/components/ui/card";
import { LockedFeature } from "@/components/panel/locked-feature";
import { loadPanel } from "@/lib/panel/context";
import { listPanelGroups } from "@/lib/panel/repo";
import { withUser } from "@/lib/db";
import { getMessages } from "@/i18n";

// Depende de la sesión: siempre por request.
export const instant = false;

export default async function TablesPage({ params }: PageProps<"/panel/[slug]/mesas">) {
  const { slug } = await params;
  const { user, wedding, has, minPlanFor } = await loadPanel(slug);
  const t = getMessages().panel.tables;
  if (!has("tables")) return <LockedFeature weddingId={wedding.id} feature="tables" planName={minPlanFor("tables")} />;
  const groups = await withUser(user.id, (tx) => listPanelGroups(tx, wedding.id));
  const byTable = Map.groupBy(groups, (g) => g.table_name ?? t.noTable);
  if (byTable.size === 0 || (byTable.size === 1 && byTable.has(t.noTable)))
    return <p className="rounded-xl border border-dashed border-input bg-card/60 px-6 py-10 text-center text-muted-foreground">{t.empty}</p>;
  return (
    <section className="space-y-4">
      <h2 className="font-heading text-3xl leading-tight font-medium">{t.title}</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[...byTable.entries()].map(([name, gs]) => (
          <Card key={name}>
            <CardContent className="py-4">
              <div className="flex items-baseline justify-between">
                <p className="font-heading text-2xl">{name}</p>
                <p className="text-sm text-muted-foreground">{t.people(gs.reduce((s, g) => s + (g.status === "confirmado" ? g.attending_count : 0), 0))}</p>
              </div>
              <ul className="mt-2 space-y-1 text-sm">
                {gs.map((g) => (
                  <li key={g.id} className="flex justify-between">
                    <span>{g.display_name}</span>
                    <span className="text-muted-foreground">{g.status === "confirmado" ? g.attending_count : "–"}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}
