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
      className="-mr-2 inline-flex min-h-11 shrink-0 items-center rounded-md px-3 text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline disabled:opacity-50"
    >
      {hidden ? t.show : t.hide}
    </button>
  );
}
