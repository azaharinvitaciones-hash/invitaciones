"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { getMessages } from "@/i18n";
import { WEDDING_STATUSES } from "@/lib/weddings/schemas";
import { inviteClientAction, removeMemberAction, setClientCanEditAction, setStatusAction } from "@/app/admin/actions";

const t = getMessages();

export function StatusSelect({ weddingId, status }: { weddingId: string; status: string }) {
  const [pending, start] = useTransition();
  return (
    <select
      aria-label={t.admin.wedding.status}
      defaultValue={status}
      disabled={pending}
      className="h-10 w-full rounded-md border bg-background px-3 text-sm"
      onChange={(e) =>
        start(async () => {
          const r = await setStatusAction(weddingId, e.target.value);
          if (r.ok) toast.success(t.admin.wedding.statusSaved);
          else toast.error(r.error);
        })
      }
    >
      {WEDDING_STATUSES.filter((s) => s !== "demo").map((s) => (
        <option key={s} value={s}>
          {t.weddingStatus[s]}
        </option>
      ))}
    </select>
  );
}

export function ClientEditSwitch({ weddingId, value, disabled }: { weddingId: string; value: boolean; disabled: boolean }) {
  const [pending, start] = useTransition();
  return (
    <Switch
      checked={value}
      disabled={disabled || pending}
      aria-label={t.admin.wedding.clientEdit}
      onCheckedChange={(v) =>
        start(async () => {
          const r = await setClientCanEditAction(weddingId, v);
          if (!r.ok) toast.error(r.error);
        })
      }
    />
  );
}

export function MembersPanel({
  weddingId,
  members,
  max,
}: {
  weddingId: string;
  members: { user_id: string; email: string | null; full_name: string | null }[];
  max: number;
}) {
  const [email, setEmail] = useState("");
  const [pending, start] = useTransition();
  const w = t.admin.wedding;
  return (
    <div className="space-y-3">
      {members.length ? (
        <ul className="divide-y rounded-lg border">
          {members.map((m) => (
            <li key={m.user_id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
              <span>
                {m.full_name ?? m.email} <span className="text-muted-foreground">{m.full_name ? m.email : ""}</span>
              </span>
              <Button
                variant="ghost"
                size="sm"
                disabled={pending}
                onClick={() => start(async () => void (await removeMemberAction(weddingId, m.user_id)))}
              >
                {t.admin.editor.remove}
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">{w.noMembers}</p>
      )}
      {members.length < max && (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const r = await inviteClientAction(weddingId, email.trim());
              if (r.ok) {
                toast.success(w.inviteSent(email.trim()));
                setEmail("");
              } else toast.error(r.error);
            });
          }}
        >
          <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="correo@pareja.com" aria-label="Correo" />
          <Button type="submit" disabled={pending}>
            {w.invite}
          </Button>
        </form>
      )}
      <p className="text-xs text-muted-foreground">{w.membersHint}</p>
    </div>
  );
}
