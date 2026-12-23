import { RequestChangeButton } from "@/components/panel/request-change";
import { PanelEmpty, PanelPageHeader } from "@/components/panel/page-header";
import { loadPanel } from "@/lib/panel/context";
import { listChangeRequests } from "@/lib/panel/repo";
import { withUser } from "@/lib/db";
import { getMessages } from "@/i18n";
import { cn } from "@/lib/utils";

// Depende de la sesión: siempre por request.
export const instant = false;

const tone = {
  abierta: "bg-warning/20",
  en_progreso: "bg-accent text-accent-foreground",
  resuelta: "bg-success/20",
  rechazada: "bg-muted text-muted-foreground",
} as const;

export default async function RequestsPage({ params }: PageProps<"/panel/[slug]/solicitudes">) {
  const { slug } = await params;
  const { user, wedding } = await loadPanel(slug);
  const rows = await withUser(user.id, (tx) => listChangeRequests(tx, wedding.id));
  const t = getMessages().panel.requests;
  const fmt = (d: Date) => new Intl.DateTimeFormat("es", { dateStyle: "medium", timeZone: wedding.timezone }).format(new Date(d));
  return (
    <section className="space-y-4">
      <PanelPageHeader
        title={t.title}
        description={t.subtitle}
        action={<RequestChangeButton weddingId={wedding.id} defaultType="otro" label={t.new} variant="default" />}
      />
      {!rows.length ? (
        <PanelEmpty>{t.empty}</PanelEmpty>
      ) : (
        <ul className="-mx-4 divide-y border-y bg-card sm:mx-0 sm:rounded-lg sm:border">
          {rows.map((r) => (
            <li key={r.id} className="space-y-1.5 px-4 py-4 sm:px-6">
              <div className="flex items-start justify-between gap-3">
                <p className="min-w-0 font-medium text-pretty">{r.title}</p>
                <span className={cn("shrink-0 rounded-full px-2.5 py-0.5 text-xs", tone[r.status])}>{t.status[r.status]}</span>
              </div>
              <p className="text-sm text-muted-foreground">
                {t.types[r.type]} · {fmt(r.created_at)}
                {r.group_name ? ` · ${r.group_name}` : ""}
              </p>
              {r.body && <p className="text-sm whitespace-pre-line text-pretty">{r.body}</p>}
              {r.resolution_note && <p className="rounded-md bg-accent/50 px-3 py-2.5 text-sm">{r.resolution_note}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
