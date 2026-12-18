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
import { ChevronLeft, ExternalLink } from "lucide-react";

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
      <Link
        href={w.is_demo ? "/admin/demos" : "/admin"}
        className="-ml-1 inline-flex items-center gap-1 rounded-md px-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-4" aria-hidden />
        {w.is_demo ? t.nav.demos : t.nav.weddings}
      </Link>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="font-heading text-3xl leading-tight font-medium sm:text-4xl">{w.title}</h1>
            <WeddingStatusBadge status={w.status} />
            {w.is_demo && <Badge variant="outline">{t.overview.demoBadge}</Badge>}
          </div>
          <p className="text-sm text-muted-foreground first-letter:uppercase">
            {new Intl.DateTimeFormat("es", { dateStyle: "full", timeStyle: "short", timeZone: w.timezone }).format(new Date(w.event_at))} ·{" "}
            {w.country_code} · {w.plan_name ?? "—"}
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href={`/vista-previa/${w.id}`} target="_blank">
            {t.wedding.preview}
            <ExternalLink aria-hidden />
          </Link>
        </Button>
      </header>
      <WeddingTabs id={w.id} />
      {children}
    </div>
  );
}
