import { Card, CardContent } from "@/components/ui/card";
import { RequestChangeButton } from "@/components/panel/request-change";
import { loadPanel } from "@/lib/panel/context";
import { listChangeRequests } from "@/lib/panel/repo";
import { withUser } from "@/lib/db";
import { getMessages } from "@/i18n";
import { cn } from "@/lib/utils";

// Depende de la sesión: siempre por request.
export const instant = false;

export default async function RequestsPage({ params }: PageProps<"/panel/[slug]/solicitudes">) {
  const { slug } = await params;
  const { user, wedding } = await loadPanel(slug);
  const rows = await withUser(user.id, (tx) => listChangeRequests(tx, wedding.id));
  const t = getMessages().panel.requests;
  const tone = { abierta: "bg-warning/20", en_progreso: "bg-accent", resuelta: "bg-success/20", rechazada: "bg-muted" } as const;
  const fmt = (d: Date) => new Intl.DateTimeFormat("es", { dateStyle: "medium" }).format(new Date(d));
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-heading text-3xl leading-tight font-medium">{t.title}</h2>
          <p className="text-muted-foreground">{t.subtitle}</p>
        </div>
        <RequestChangeButton weddingId={wedding.id} defaultType="otro" label={t.new} variant="default" />
      </div>
      {!rows.length ? (
        <p className="rounded-xl border border-dashed border-input bg-card/60 px-6 py-10 text-center text-muted-foreground">{t.empty}</p>
      ) : (
        <ul className="space-y-3">
          {rows.map((r) => (
            <li key={r.id}>
              <Card>
                <CardContent className="space-y-1 py-4">
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-medium">{r.title}</p>
                    <span className={cn("shrink-0 rounded-full px-2.5 py-0.5 text-xs", tone[r.status])}>{t.status[r.status]}</span>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {t.types[r.type]} · {fmt(r.created_at)}
                    {r.group_name ? ` · ${r.group_name}` : ""}
                  </p>
                  {r.body && <p className="text-sm whitespace-pre-line">{r.body}</p>}
                  {r.resolution_note && <p className="rounded-lg bg-accent/50 p-3 text-sm">{r.resolution_note}</p>}
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
