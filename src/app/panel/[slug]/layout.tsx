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
    // En el teléfono la barra de secciones va fija abajo: el contenido deja espacio para ella.
    <div className="-mt-3 space-y-5 pb-24 sm:mt-0 md:space-y-6 md:pb-0">
      <header className="space-y-1.5 md:space-y-2">
        <h1 className="font-heading text-[2rem] leading-[1.05] font-medium text-balance sm:text-5xl">{wedding.title}</h1>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-muted-foreground">
          <span>{t.summary.daysToEvent(daysUntil(wedding.event_at))}</span>
          <WeddingStatusBadge status={wedding.status} />
          <span className="inline-flex items-center gap-1.5 text-xs">
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60 motion-reduce:hidden" />
              <span className="relative inline-flex size-2 rounded-full bg-success" />
            </span>
            {t.live}
          </span>
        </div>
      </header>
      <PanelTabs slug={slug} />
      <LiveRefresh weddingId={wedding.id} realtime={isSupabaseConfigured} />
      {children}
    </div>
  );
}
