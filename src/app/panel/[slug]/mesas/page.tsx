import { LockedFeature } from "@/components/panel/locked-feature";
import { PanelEmpty, PanelPageHeader } from "@/components/panel/page-header";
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
  const header = <PanelPageHeader title={t.title} />;
  if (!has("tables"))
    return (
      <section className="space-y-4">
        {header}
        <LockedFeature weddingId={wedding.id} feature="tables" planName={minPlanFor("tables")} />
      </section>
    );
  const groups = await withUser(user.id, (tx) => listPanelGroups(tx, wedding.id));
  const byTable = Map.groupBy(groups, (g) => g.table_name ?? t.noTable);
  const empty = byTable.size === 0 || (byTable.size === 1 && byTable.has(t.noTable));
  return (
    <section className="space-y-4">
      {header}
      {empty ? (
        <PanelEmpty>{t.empty}</PanelEmpty>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[...byTable.entries()].map(([name, gs]) => (
            <section key={name} className="rounded-lg border bg-card px-4 py-4 sm:px-5">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="min-w-0 truncate font-heading text-2xl leading-tight font-medium">{name}</h3>
                <p className="nums shrink-0 text-sm text-muted-foreground">
                  {t.people(gs.reduce((s, g) => s + (g.status === "confirmado" ? g.attending_count : 0), 0))}
                </p>
              </div>
              <ul className="mt-3 divide-y text-sm">
                {gs.map((g) => (
                  <li key={g.id} className="flex justify-between gap-3 py-1.5">
                    <span className="min-w-0 truncate">{g.display_name}</span>
                    <span className="nums text-muted-foreground">{g.status === "confirmado" ? g.attending_count : "–"}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </section>
  );
}
