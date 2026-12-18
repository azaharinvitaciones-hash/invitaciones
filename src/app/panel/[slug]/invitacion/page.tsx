import { Card, CardContent } from "@/components/ui/card";
import { ApproveDesign } from "@/components/panel/approve-design";
import { RequestChangeButton } from "@/components/panel/request-change";
import { loadPanel } from "@/lib/panel/context";
import { designRounds } from "@/lib/panel/repo";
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
    <div className="grid gap-6 lg:grid-cols-[1fr_420px]">
      <div className="space-y-5">
        <h2 className="font-heading text-3xl leading-tight font-medium">{t.title}</h2>
        <ol className="grid grid-cols-4 gap-2" aria-label={t.title}>
          {STEPS.map((s, i) => (
            <li key={s} aria-current={wedding.status === s ? "step" : undefined} className="space-y-2 text-center">
              <span className={cn("block h-2 rounded-full", reached(i) ? "bg-gold" : "bg-muted")} />
              <span className={cn("text-xs sm:text-sm", wedding.status === s ? "font-medium" : "text-muted-foreground")}>{t.steps[s]}</span>
            </li>
          ))}
        </ol>
        <Card>
          <CardContent className="space-y-4 py-5">
            <p>{t.stepHelp[wedding.status]}</p>
            {wedding.status === "en_revision" && <ApproveDesign weddingId={wedding.id} />}
            <RequestChangeButton weddingId={wedding.id} defaultType="diseno" label={t.requestDesign} />
            <p className="text-sm text-muted-foreground">{t.rounds(rounds.used, rounds.included)}</p>
          </CardContent>
        </Card>
        <a href={`/vista-previa/${wedding.id}`} target="_blank" className="inline-block text-sm underline underline-offset-4">
          {t.open} ↗
        </a>
      </div>
      <div className="mx-auto w-[360px] max-w-full overflow-hidden rounded-[2.5rem] border-8 border-neutral-900 shadow-xl">
        <iframe title={t.title} src={`/vista-previa/${wedding.id}`} className="h-[700px] w-full bg-white" />
      </div>
    </div>
  );
}
