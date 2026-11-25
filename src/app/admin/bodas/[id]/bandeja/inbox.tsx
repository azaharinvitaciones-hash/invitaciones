"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { getMessages } from "@/i18n";
import { cn } from "@/lib/utils";
import { addQuickReplyAction, markThreadReadAction, replyInboxAction, simulateInboundAction } from "@/app/admin/actions";

const t = getMessages().admin.whatsapp.inbox;

export type Thread = { id: string; phone_e164: string; group_name: string | null; last_message_at: Date; unread_count: number; preview: string | null; opted_out: boolean };
export type Msg = { id: string; direction: "entrante" | "saliente"; body: string | null; created_at: Date; status: string; label?: string };
export type QuickReply = { id: string; title: string; body: string };

export function Inbox({
  weddingId,
  threads,
  active,
  messages,
  quickReplies,
  mock,
}: {
  weddingId: string;
  threads: Thread[];
  active: Thread | null;
  messages: Msg[];
  quickReplies: QuickReply[];
  mock: boolean;
}) {
  const router = useRouter();
  const sp = useSearchParams();
  const [text, setText] = useState("");
  const [pending, start] = useTransition();
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
    if (active?.unread_count) void markThreadReadAction(active.id);
  }, [active?.id, active?.unread_count, messages.length]);

  const open = (id: string) => {
    const p = new URLSearchParams(sp.toString());
    p.set("c", id);
    router.push(`?${p.toString()}`);
  };

  return (
    <div className="space-y-4">
      <div className="grid min-h-[480px] gap-4 md:grid-cols-[280px_1fr]">
        <ul className="divide-y overflow-y-auto rounded-xl border bg-card md:max-h-[620px]" aria-label="Conversaciones">
          {!threads.length && <li className="p-4 text-sm text-muted-foreground">{t.empty}</li>}
          {threads.map((th) => (
            <li key={th.id}>
              <button
                type="button"
                onClick={() => open(th.id)}
                aria-current={active?.id === th.id}
                className={cn("w-full px-3 py-3 text-left hover:bg-muted/40", active?.id === th.id && "bg-accent")}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium">{th.group_name ?? t.unknown}</span>
                  {th.unread_count > 0 && <span className="rounded-full bg-primary px-2 text-xs text-primary-foreground">{th.unread_count}</span>}
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  {th.phone_e164} · {th.preview}
                </span>
              </button>
            </li>
          ))}
        </ul>

        <section className="flex flex-col rounded-xl border bg-card">
          {active ? (
            <>
              <header className="border-b px-4 py-3">
                <p className="font-medium">{active.group_name ?? t.unknown}</p>
                <p className="text-xs text-muted-foreground">
                  {active.phone_e164}
                  {active.opted_out ? ` · ${t.optedOut}` : ""}
                </p>
              </header>
              <div className="flex-1 space-y-2 overflow-y-auto p-4 md:max-h-[440px]" aria-live="polite">
                {messages.map((m) => (
                  <div key={m.id} className={cn("max-w-[80%] rounded-2xl px-3 py-2 text-sm", m.direction === "entrante" ? "bg-muted" : "ml-auto bg-primary text-primary-foreground")}>
                    <p className="whitespace-pre-line">{m.body}</p>
                    <p className={cn("mt-1 text-[10px]", m.direction === "entrante" ? "text-muted-foreground" : "opacity-70")}>{m.label}</p>
                  </div>
                ))}
                <div ref={bottom} />
              </div>
              <form
                className="space-y-2 border-t p-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  start(async () => {
                    const r = await replyInboxAction(weddingId, active.id, text);
                    if (r.ok) setText("");
                    else toast.error(r.error);
                  });
                }}
              >
                {quickReplies.length > 0 && (
                  <div className="flex flex-wrap gap-1" aria-label={t.quickReplies}>
                    {quickReplies.map((q) => (
                      <button key={q.id} type="button" onClick={() => setText(q.body)} className="rounded-full border px-2.5 py-0.5 text-xs hover:bg-accent">
                        {q.title}
                      </button>
                    ))}
                  </div>
                )}
                <div className="flex gap-2">
                  <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} placeholder={t.reply} aria-label={t.reply} />
                  <Button type="submit" disabled={pending || !text.trim()}>
                    {t.send}
                  </Button>
                </div>
                {text.trim() && (
                  <button
                    type="button"
                    className="text-xs underline underline-offset-2"
                    onClick={() => {
                      const title = prompt(t.quickTitle);
                      if (title) start(async () => void (await addQuickReplyAction(weddingId, title, text)));
                    }}
                  >
                    {t.addQuick}
                  </button>
                )}
              </form>
            </>
          ) : (
            <p className="m-auto p-6 text-sm text-muted-foreground">{t.empty}</p>
          )}
        </section>
      </div>

      {mock && (
        <form
          className="grid gap-2 rounded-xl border border-dashed p-3 sm:grid-cols-[10rem_1fr_auto]"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            start(async () => {
              const r = await simulateInboundAction(String(fd.get("phone")), String(fd.get("body")));
              if (!r.ok) toast.error(r.error);
            });
          }}
        >
          <p className="text-xs text-muted-foreground sm:col-span-3">{t.simulate}</p>
          <Input name="phone" placeholder={t.simulatePhone} aria-label={t.simulatePhone} defaultValue={active?.phone_e164 ?? "+573005550005"} />
          <Input name="body" placeholder={t.simulateBody} aria-label={t.simulateBody} defaultValue="¿Puedo llevar a mi hijo?" />
          <Button type="submit" variant="outline" disabled={pending}>
            ↵
          </Button>
        </form>
      )}
    </div>
  );
}
