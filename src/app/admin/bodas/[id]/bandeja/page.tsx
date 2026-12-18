import { requireStaff } from "@/lib/auth/session";
import { withUser } from "@/lib/db";
import { providerName } from "@/lib/whatsapp/provider";
import { ProviderBanner } from "@/components/admin/provider-banner";
import { LiveRefresh } from "@/components/panel/live-refresh";
import { isSupabaseConfigured } from "@/lib/env";
import { getMessages } from "@/i18n";
import { Inbox, type Msg, type QuickReply, type Thread } from "./inbox";

// Depende de la sesión: siempre por request.
export const instant = false;

/** Bandeja asistida (Concierge): respuestas de los invitados por WhatsApp. */
export default async function InboxPage({ params, searchParams }: PageProps<"/admin/bodas/[id]/bandeja">) {
  const { id } = await params;
  const { c } = await searchParams;
  const user = await requireStaff();
  const data = await withUser(user.id, async (tx) => {
    const [w] = await tx.query<{ features: Record<string, unknown>; timezone: string }>(`select features, timezone from public.weddings where id = $1`, [id]);
    const threads = await tx.query<Thread>(
      `select t.id, t.phone_e164, g.display_name as group_name, t.last_message_at, t.unread_count, (g.opted_out_at is not null) as opted_out,
              (select m.body from public.messages m where m.wedding_id = t.wedding_id and m.phone_e164 = t.phone_e164 order by m.created_at desc limit 1) as preview
       from public.inbox_threads t left join public.guest_groups g on g.id = t.group_id
       where t.wedding_id = $1 order by t.last_message_at desc`,
      [id],
    );
    const active = threads.find((x) => x.id === c) ?? threads[0] ?? null;
    const messages = active
      ? await tx.query<Msg>(
          `select id, direction, body, created_at, status::text from public.messages
           where wedding_id = $1 and phone_e164 = $2 order by created_at`,
          [id, active.phone_e164],
        )
      : [];
    const quickReplies = await tx.query<QuickReply>(`select id, title, body from public.quick_replies order by wedding_id nulls first, title`);
    return { w: w!, threads, active, messages, quickReplies };
  });
  const t = getMessages().admin.whatsapp.inbox;
  const enabled = data.w.features.wa_inbox === true;
  return (
    <div className="space-y-4">
      <ProviderBanner />
      <LiveRefresh weddingId={id} realtime={isSupabaseConfigured} />
      <h2 className="font-heading text-2xl leading-tight font-medium">{t.title}</h2>
      {!enabled && <p className="rounded-lg bg-muted p-3 text-sm">{t.featureOff}</p>}
      <Inbox
        weddingId={id}
        threads={data.threads}
        active={data.active}
        messages={data.messages.map((m) => ({
          ...m,
          label: new Intl.DateTimeFormat("es", { dateStyle: "short", timeStyle: "short", hour12: true, timeZone: data.w.timezone }).format(new Date(m.created_at)),
        }))}
        quickReplies={data.quickReplies}
        mock={providerName() === "mock"}
      />
    </div>
  );
}
