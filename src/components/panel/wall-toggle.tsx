"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { getMessages } from "@/i18n";
import { setMessageHiddenAction } from "@/app/panel/actions";

export function WallToggle({ groupId, hidden }: { groupId: string; hidden: boolean }) {
  const t = getMessages().panel.wall;
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => start(async () => {
        const r = await setMessageHiddenAction(groupId, !hidden);
        if (!r.ok) toast.error(r.error);
      })}
      className="min-h-9 rounded-full border px-3 text-xs text-muted-foreground hover:text-foreground"
    >
      {hidden ? t.show : t.hide}
    </button>
  );
}
