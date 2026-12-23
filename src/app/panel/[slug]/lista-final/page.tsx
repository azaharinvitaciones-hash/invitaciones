import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LockedFeature } from "@/components/panel/locked-feature";
import { PanelBlock, PanelPageHeader } from "@/components/panel/page-header";
import { loadPanel } from "@/lib/panel/context";
import { buildFinalList } from "@/lib/export/final-list";
import { withUser } from "@/lib/db";
import { getMessages } from "@/i18n";

// Depende de la sesión: siempre por request.
export const instant = false;

export default async function FinalListPage({ params }: PageProps<"/panel/[slug]/lista-final">) {
  const { slug } = await params;
  const { user, wedding, has, minPlanFor } = await loadPanel(slug);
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
      <PanelPageHeader title={t.title} description={t.subtitle(full, has("tables"))} />

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {tiles.map((x) => (
          <div key={x.label} className="flex flex-col justify-between gap-3 rounded-lg border bg-card px-4 py-3 sm:px-5 sm:py-4">
            <dt className="text-sm leading-snug text-muted-foreground">{x.label}</dt>
            <dd className="nums font-heading text-4xl leading-none font-medium" data-testid={`final-${x.label}`}>
              {x.value}
            </dd>
          </div>
        ))}
      </dl>

      <div className="space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button asChild size="lg" className="min-h-12">
            <a href={`/api/bodas/${wedding.id}/lista-final/xlsx`}>
              <Download aria-hidden />
              {t.excel}
            </a>
          </Button>
          <Button asChild size="lg" variant="outline" className="min-h-12">
            <a href={`/api/bodas/${wedding.id}/lista-final/pdf`}>
              <Download aria-hidden />
              {t.pdf}
            </a>
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">{t.pendingNote(list.totals.pendingGroups)}</p>
      </div>

      {full && list.menus.length > 0 && (
        <PanelBlock title={t.menus}>
          <ul className="grid gap-2 sm:grid-cols-2">
            {list.menus.map((m) => (
              <li key={m.menu} className="flex justify-between gap-3 rounded-md bg-muted/60 px-4 py-2.5">
                <span>{m.menu}</span>
                <span className="nums font-medium">{m.count}</span>
              </li>
            ))}
          </ul>
        </PanelBlock>
      )}
      {!full && (
        <div className="space-y-3">
          <p className="text-sm">{t.basicNote}</p>
          <LockedFeature weddingId={wedding.id} feature="export_level" planName={minPlanFor("export_level")} />
        </div>
      )}
    </section>
  );
}
