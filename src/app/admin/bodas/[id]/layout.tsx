import Link from "next/link";
import { notFound } from "next/navigation";
import { WeddingStatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { requireStaff } from "@/lib/auth/session";
import { withUser } from "@/lib/db";
import { getWedding } from "@/lib/weddings/repo";
import { getMessages } from "@/i18n";
import { WeddingTabs } from "@/components/admin/wedding-tabs";

// Depende de la sesión: siempre por request.
export const instant = false;

export default async function WeddingLayout({ children, params }: LayoutProps<"/admin/bodas/[id]">) {
  const { id } = await params;
  const user = await requireStaff();
  const w = await withUser(user.id, (tx) => getWedding(tx, id)).catch(() => null);
  if (!w) notFound();
  const t = getMessages().admin;
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <WeddingStatusBadge status={w.status} />
            {w.is_demo && <Badge variant="outline">{t.overview.demoBadge}</Badge>}
          </div>
          <h1 className="font-heading text-4xl font-medium">{w.title}</h1>
          <p className="text-sm text-muted-foreground">
            {new Intl.DateTimeFormat("es", { dateStyle: "full", timeStyle: "short", timeZone: w.timezone }).format(new Date(w.event_at))} ·{" "}
            {w.country_code} · {w.plan_name ?? "—"}
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href={`/vista-previa/${w.id}`} target="_blank">
            {t.wedding.preview}
          </Link>
        </Button>
      </header>
      <WeddingTabs id={w.id} />
      {children}
    </div>
  );
}
