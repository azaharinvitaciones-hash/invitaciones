import { WeddingStatusBadge } from "@/components/shared/status-badge";
import { PanelTabs } from "@/components/panel/panel-tabs";
import { LiveRefresh } from "@/components/panel/live-refresh";
import { loadPanel } from "@/lib/panel/context";
import { isSupabaseConfigured } from "@/lib/env";
import { daysUntil } from "@/lib/dates";
import { getMessages } from "@/i18n";

// Depende de la sesión: siempre por request.
export const instant = false;

export default async function PanelWeddingLayout({ children, params }: LayoutProps<"/panel/[slug]">) {
  const { slug } = await params;
  const { wedding } = await loadPanel(slug);
  const t = getMessages().panel;
  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <div className="flex items-center gap-2">
          <WeddingStatusBadge status={wedding.status} />
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60 motion-reduce:hidden" />
              <span className="relative inline-flex size-2 rounded-full bg-success" />
            </span>
            {t.live}
          </span>
        </div>
        <h1 className="font-heading text-4xl font-medium sm:text-5xl">{wedding.title}</h1>
        <p className="text-muted-foreground">{t.summary.daysToEvent(daysUntil(wedding.event_at))}</p>
      </header>
      <PanelTabs slug={slug} />
      <LiveRefresh weddingId={wedding.id} realtime={isSupabaseConfigured} />
      {children}
    </div>
  );
}
