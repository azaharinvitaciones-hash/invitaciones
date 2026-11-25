"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { getMessages } from "@/i18n";
import { approveDesignAction } from "@/app/panel/actions";

export function ApproveDesign({ weddingId }: { weddingId: string }) {
  const t = getMessages().panel.invitation;
  const [comment, setComment] = useState("");
  const [pending, start] = useTransition();
  return (
    <div className="space-y-2">
      <Textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder={t.approveComment} aria-label={t.approveComment} rows={2} />
      <Button
        className="min-h-11 w-full"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await approveDesignAction(weddingId, comment);
            if (r.ok) toast.success(t.approved);
            else toast.error(r.error);
          })
        }
      >
        {t.approve}
      </Button>
    </div>
  );
}
