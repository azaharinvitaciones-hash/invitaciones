import { requireStaff } from "@/lib/auth/session";
import { withUser } from "@/lib/db";
import { listTemplates } from "@/lib/whatsapp/queue";
import { sendMode } from "@/lib/whatsapp/config";
import { ProviderBanner } from "@/components/admin/provider-banner";
import { LiveRefresh } from "@/components/panel/live-refresh";
import { isSupabaseConfigured } from "@/lib/env";
import { formatShortDate } from "@/invitation/format";
import { getMessages } from "@/i18n";
import { RemindersEditor } from "./reminders";

// Depende de la sesión: siempre por request.
export const instant = false;
export const maxDuration = 60;

type Job = { status: "programado" | "enviando" | "enviado" | "omitido" | "fallido"; display_name: string; days: number; run_after: Date; last_error: string | null };

export default async function RemindersPage({ params }: PageProps<"/admin/bodas/[id]/recordatorios">) {
  const { id } = await params;
  const user = await requireStaff();
  const data = await withUser(user.id, async (tx) => {
    const [w] = await tx.query<{ features: Record<string, unknown>; reminder_window: { from: string; to: string }; rsvp_deadline: Date | null; timezone: string; status: string }>(
      `select features, reminder_window, rsvp_deadline, timezone, status from public.weddings where id = $1`,
      [id],
    );
    const rules = await tx.query<{ days: number; templateId: string | null; maxAttempts: number; active: boolean }>(
      `select days_before_deadline as days, template_id as "templateId", max_attempts as "maxAttempts", is_active as active
       from public.reminder_rules where wedding_id = $1 order by days_before_deadline desc`,
      [id],
    );
    const jobs = await tx.query<Job>(
      `select j.status::text as status, g.display_name, rr.days_before_deadline as days, j.run_after, j.last_error
       from public.reminder_jobs j join public.guest_groups g on g.id = j.group_id join public.reminder_rules rr on rr.id = j.rule_id
       where j.wedding_id = $1 order by j.updated_at desc limit 200`,
      [id],
    );
    return { w: w!, rules, jobs, templates: await listTemplates(tx) };
  });
  const t = getMessages().admin.whatsapp.reminders;
  const enabled = data.w.features.wa_reminders === true;
  const ready = sendMode() === "live" && data.templates.some((x) => x.purpose === "recordatorio" && x.approved);
  const counts = data.jobs.reduce<Record<string, number>>((acc, j) => ({ ...acc, [j.status]: (acc[j.status] ?? 0) + 1 }), {});
  return (
    <div className="space-y-4">
      <ProviderBanner />
      <LiveRefresh weddingId={id} realtime={isSupabaseConfigured} />
      <div>
        <h2 className="font-heading text-2xl leading-tight font-medium">{t.title}</h2>
        <p className="text-sm text-muted-foreground">{t.intro}</p>
        <p className="text-sm">{data.w.rsvp_deadline ? t.deadline(formatShortDate(new Date(data.w.rsvp_deadline).toISOString(), data.w.timezone)) : t.noDeadline}</p>
        {enabled && data.w.status !== "enviada" && <p className="text-sm text-muted-foreground">{t.mustBeSent}</p>}
      </div>
      {!enabled && <p className="rounded-lg bg-muted p-3 text-sm">{t.featureOff}</p>}
      {enabled && !ready && <p className="rounded-lg bg-warning/20 p-3 text-sm">{t.needsTemplate}</p>}
      <RemindersEditor weddingId={id} rules={data.rules} window={data.w.reminder_window} templates={data.templates} disabled={!enabled} />
      <section className="space-y-2">
        <h3 className="font-medium">{t.jobs}</h3>
        <div className="flex flex-wrap gap-2 text-sm">
          {(Object.keys(t.jobStatus) as Job["status"][]).map((s) => (
            <span key={s} className="rounded-full bg-muted px-3 py-1">
              {t.jobStatus[s]}: {counts[s] ?? 0}
            </span>
          ))}
        </div>
        {data.jobs.length > 0 && (
          <ul className="divide-y rounded-xl border bg-card text-sm">
            {data.jobs.slice(0, 50).map((j, i) => (
              <li key={i} className="flex justify-between gap-3 px-4 py-2">
                <span>
                  {j.display_name} · <span className="text-muted-foreground">{t.rule(j.days)}</span>
                </span>
                <span className="text-muted-foreground" title={j.last_error ?? undefined}>
                  {t.jobStatus[j.status]}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
