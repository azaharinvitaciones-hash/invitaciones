import { ExternalLink } from "lucide-react";
import { ApproveDesign } from "@/components/panel/approve-design";
import { RequestChangeButton } from "@/components/panel/request-change";
import { PanelBlock, PanelPageHeader } from "@/components/panel/page-header";
import { loadPanel } from "@/lib/panel/context";
import { designRounds } from "@/lib/panel/repo";
import { PreviewFrame } from "@/components/shared/preview-frame";
import { withUser } from "@/lib/db";
import { getMessages } from "@/i18n";
import { cn } from "@/lib/utils";

// Depende de la sesión: siempre por request.
export const instant = false;

const STEPS = ["en_diseno", "en_revision", "aprobada", "enviada"] as const;

export default async function InvitationStatusPage({ params }: PageProps<"/panel/[slug]/invitacion">) {
  const { slug } = await params;
  const { user, wedding } = await loadPanel(slug);
  const rounds = await withUser(user.id, (tx) => designRounds(tx, wedding.id));
  const t = getMessages().panel.invitation;
  const current = Math.max(0, STEPS.indexOf(wedding.status as (typeof STEPS)[number]));
  const reached = (i: number) => (["evento_pasado", "archivada"].includes(wedding.status) ? true : wedding.status === "pagada" ? false : i <= current);

  return (
    // minmax(0,1fr): el marco del teléfono no puede ensanchar la columna en pantallas angostas.
    <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-10">
      <div className="space-y-5">
        <PanelPageHeader title={t.title} />
        <ol className="grid grid-cols-4 gap-1.5 sm:gap-2" aria-label={t.title}>
          {STEPS.map((s, i) => (
            <li key={s} aria-current={wedding.status === s ? "step" : undefined} className="min-w-0 space-y-2 text-center">
              <span className={cn("block h-1.5 rounded-full", reached(i) ? "bg-gold" : "bg-muted")} />
              <span className={cn("block text-xs leading-tight sm:text-sm", wedding.status === s ? "font-medium" : "text-muted-foreground")}>{t.steps[s]}</span>
            </li>
          ))}
        </ol>
        <PanelBlock className="space-y-4">
          <p className="text-pretty">{t.stepHelp[wedding.status]}</p>
          {wedding.status === "en_revision" && <ApproveDesign weddingId={wedding.id} />}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <RequestChangeButton weddingId={wedding.id} defaultType="diseno" label={t.requestDesign} />
            <p className="nums text-sm text-muted-foreground">{t.rounds(rounds.used, rounds.included)}</p>
          </div>
        </PanelBlock>
        <a
          href={`/vista-previa/${wedding.id}`}
          target="_blank"
          rel="noopener"
          className="-ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-md px-2 text-sm underline underline-offset-4 transition-colors hover:text-primary"
        >
          {t.open}
          <ExternalLink className="size-3.5" aria-hidden />
        </a>
      </div>
      <div className="mx-auto w-full max-w-[360px] overflow-hidden rounded-[2.5rem] border-[9px] border-[#1C2319] bg-card shadow-[0_50px_90px_-30px_rgb(0_0_0/0.6)]">
        <PreviewFrame title={t.title} src={`/vista-previa/${wedding.id}`} className="block h-[min(700px,78svh)] w-full bg-card" />
      </div>
    </div>
  );
}
