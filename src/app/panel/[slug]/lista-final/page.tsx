import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { LockedFeature } from "@/components/panel/locked-feature";
import { loadPanel } from "@/lib/panel/context";
import { buildFinalList } from "@/lib/export/final-list";
import { withUser } from "@/lib/db";
import { getMessages } from "@/i18n";

// Depende de la sesión: siempre por request.
export const instant = false;

export default async function FinalListPage({ params }: PageProps<"/panel/[slug]/lista-final">) {
  const { slug } = await params;
  const { user, wedding, minPlanFor } = await loadPanel(slug);
  const list = (await withUser(user.id, (tx) => buildFinalList(tx, wedding.id)))!;
  const t = getMessages().panel.finalList;
  const full = list.wedding.level === "completa";
  const tiles = [
    { label: t.people, value: list.totals.people },
    { label: t.groups, value: list.totals.groups },
    ...(full ? [{ label: t.allergies, value: list.totals.withAllergies }, { label: t.children, value: list.totals.children }] : []),
  ];
  return (
    <section className="space-y-5">
      <div>
        <h2 className="font-heading text-3xl leading-tight font-medium">{t.title}</h2>
        <p className="text-muted-foreground">{t.subtitle}</p>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {tiles.map((x) => (
          <Card key={x.label}>
            <CardContent className="py-4">
              <p className="text-sm text-muted-foreground">{x.label}</p>
              <p className="nums font-heading text-4xl font-medium" data-testid={`final-${x.label}`}>
                {x.value}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">{t.pendingNote(list.totals.pendingGroups)}</p>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button asChild size="lg" className="min-h-12">
          <a href={`/api/bodas/${wedding.id}/lista-final/xlsx`}>{t.excel}</a>
        </Button>
        <Button asChild size="lg" variant="outline" className="min-h-12">
          <a href={`/api/bodas/${wedding.id}/lista-final/pdf`}>{t.pdf}</a>
        </Button>
      </div>
      {full && list.menus.length > 0 && (
        <Card>
          <CardContent className="py-5">
            <h3 className="mb-3 font-medium">{t.menus}</h3>
            <ul className="grid gap-2 sm:grid-cols-2">
              {list.menus.map((m) => (
                <li key={m.menu} className="flex justify-between rounded-xl bg-muted/50 px-4 py-2">
                  <span>{m.menu}</span>
                  <span className="font-medium tabular-nums">{m.count}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
      {!full && (
        <>
          <p className="text-sm">{t.basicNote}</p>
          <LockedFeature weddingId={wedding.id} feature="export_level" planName={minPlanFor("export_level")} />
        </>
      )}
    </section>
  );
}
