"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getMessages } from "@/i18n";
import { CUSTOM_MESSAGE_MAX, paramsFor, personalize, renderTemplate } from "@/lib/whatsapp/templates";
import { customManualLinksAction, sendCustomMessageAction } from "@/app/admin/actions";
import { toastResult } from "./toast-result";

const t = getMessages().admin.whatsapp.custom;
const ts = getMessages().admin.whatsapp.sends;

export type CustomMessageContext = { templateId: string | null; templateBody: string | null; approved: boolean; coupleTitle: string; siteUrl: string };
type Link = { id: string; display_name: string; phone_e164: string | null; text: string; url: string | null };

/**
 * Mensaje libre por WhatsApp a todos los invitados (o a los seleccionados en la tabla).
 * El enlace de la invitación lo pone la plantilla: no depende de lo que se escriba.
 */
export function CustomMessage({
  weddingId,
  context,
  sendableCount,
  selectedIds,
  sample,
  live,
  dailyLimit,
  onLinks,
  onSent,
}: {
  weddingId: string;
  context: CustomMessageContext;
  /** Envíos reales activados (si no, se simula). */
  live: boolean;
  dailyLimit: number;
  /** Grupos con teléfono, con aceptación y sin baja. */
  sendableCount: number;
  selectedIds: string[];
  /** Grupo de ejemplo para la vista previa. */
  sample: { display_name: string } | null;
  onLinks: (links: Link[]) => void;
  onSent: () => void;
}) {
  const [message, setMessage] = useState<string>(t.defaultText);
  const [target, setTarget] = useState<"all" | "selected">("all");
  const [schedule, setSchedule] = useState("");
  /** ID del envío que se está confirmando: repetir el clic no crea otro. */
  const [confirming, setConfirming] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (!context.templateBody) {
    return <p className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm">{t.missingTemplate}</p>;
  }

  const count = target === "all" ? sendableCount : selectedIds.length;
  const tooLong = message.length > CUSTOM_MESSAGE_MAX;
  const blocked = live && !context.approved;
  const canSend = message.trim().length > 0 && !tooLong && count > 0 && !pending;
  const apiTarget = target === "all" ? ("all" as const) : selectedIds;

  const preview = sample
    ? (() => {
        const vars = { groupName: sample.display_name, coupleTitle: context.coupleTitle, link: `${context.siteUrl}/i/…` };
        return renderTemplate(context.templateBody, paramsFor(["nombre_grupo", "mensaje", "enlace"], { ...vars, message: personalize(message, vars) }));
      })()
    : null;

  return (
    <section className="space-y-4 rounded-xl border bg-card p-4" aria-labelledby="custom-msg-title">
      <div className="space-y-1">
        <h2 id="custom-msg-title" className="font-medium">
          {t.title}
        </h2>
        <p className="text-sm text-muted-foreground">{t.intro}</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-3">
          <label className="block space-y-1 text-sm">
            <span className="flex justify-between">
              <span>{t.label}</span>
              <span className={tooLong ? "text-destructive" : "text-muted-foreground"}>{t.count(message.length, CUSTOM_MESSAGE_MAX)}</span>
            </span>
            <Textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={t.placeholder}
              rows={5}
              aria-invalid={tooLong || undefined}
            />
            <span className="block text-xs text-muted-foreground">
              {t.vars} {t.apiNote}
            </span>
          </label>

          <fieldset className="space-y-1 text-sm">
            <legend className="mb-1">{t.recipients}</legend>
            <label className="flex items-center gap-2">
              <input type="radio" name="custom-target" checked={target === "all"} onChange={() => setTarget("all")} />
              {t.toAll(sendableCount)}
            </label>
            <label className="flex items-center gap-2">
              <input type="radio" name="custom-target" checked={target === "selected"} onChange={() => setTarget("selected")} />
              {t.toSelected(selectedIds.length)}
            </label>
          </fieldset>

          <label className="block space-y-1 text-sm">
            <span>{getMessages().admin.whatsapp.sends.schedule}</span>
            <Input type="datetime-local" value={schedule} onChange={(e) => setSchedule(e.target.value)} title={getMessages().admin.whatsapp.sends.scheduleHint} />
          </label>

          <div className="flex flex-wrap gap-2">
            <Button disabled={!canSend || blocked} onClick={() => setConfirming(crypto.randomUUID())}>
              {pending ? getMessages().admin.whatsapp.sends.sending : schedule ? t.schedule(count) : t.send(count)}
            </Button>
            <Button
              variant="outline"
              disabled={!canSend}
              onClick={() =>
                start(async () => {
                  const r = await customManualLinksAction(weddingId, apiTarget, message);
                  if (r.ok) onLinks(r.data);
                  else toast.error(r.error);
                })
              }
            >
              {t.manual}
            </Button>
          </div>
          {blocked && <p className="text-sm text-muted-foreground">{ts.notApproved}</p>}
        </div>

        <div className="space-y-1 text-sm">
          <span className="text-muted-foreground">{sample ? t.preview(sample.display_name) : t.previewEmpty}</span>
          {preview && (
            <div className="rounded-lg rounded-tl-none border bg-success/10 p-3 whitespace-pre-wrap">{preview}</div>
          )}
        </div>
      </div>

      <Dialog open={confirming !== null} onOpenChange={(o) => !o && setConfirming(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t.confirmTitle}</DialogTitle>
            <DialogDescription>
              {t.confirmBody(count, schedule || null)} {live ? ts.confirmLimit(dailyLimit) : ts.confirmMock}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirming(null)}>
              {t.cancel}
            </Button>
            <Button
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const r = await sendCustomMessageAction(weddingId, apiTarget, message, schedule || null, confirming!);
                  setConfirming(null);
                  if (!r.ok) return void toast.error(r.error);
                  toastResult(r.data);
                  onSent();
                })
              }
            >
              {t.confirm}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
