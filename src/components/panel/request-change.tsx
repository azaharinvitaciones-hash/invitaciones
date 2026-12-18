"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { getMessages } from "@/i18n";
import { createRequestAction } from "@/app/panel/actions";

type ReqType = "diseno" | "agregar_invitados" | "quitar_invitados" | "corregir_datos" | "otro";

/** Botón "Solicitar cambio": en cualquier invitado o en el diseño. Crea un ticket para el equipo. */
export function RequestChangeButton({
  weddingId,
  groupId,
  groupName,
  defaultType = "corregir_datos",
  label,
  variant = "outline",
}: {
  weddingId: string;
  groupId?: string;
  groupName?: string;
  defaultType?: ReqType;
  label?: string;
  variant?: "outline" | "default";
}) {
  const t = getMessages().panel.requests;
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const types: ReqType[] = groupId ? ["corregir_datos", "quitar_invitados", "otro"] : ["diseno", "agregar_invitados", "quitar_invitados", "corregir_datos", "otro"];
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={variant} className="min-h-11">
          {label ?? getMessages().panel.guests.requestChange}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t.new}</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            start(async () => {
              const r = await createRequestAction(weddingId, {
                type: fd.get("type"),
                title: fd.get("title"),
                body: fd.get("body"),
                groupId: groupId ?? null,
              });
              if (r.ok) {
                toast.success(t.sent);
                setOpen(false);
              } else toast.error(r.error);
            });
          }}
        >
          {groupName && <p className="text-sm text-muted-foreground">{t.about(groupName)}</p>}
          <div className="space-y-1.5">
            <Label htmlFor="rq-type">{t.type}</Label>
            <select id="rq-type" name="type" defaultValue={defaultType} className="h-11 w-full min-w-0 rounded-lg border border-input bg-background px-3 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50">
              {types.map((x) => (
                <option key={x} value={x}>
                  {t.types[x]}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rq-title">{t.titleLabel}</Label>
            <Input id="rq-title" name="title" required maxLength={200} className="h-11" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rq-body">{t.body}</Label>
            <Textarea id="rq-body" name="body" rows={4} maxLength={4000} placeholder={t.bodyPlaceholder} />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={pending} className="min-h-11 w-full sm:w-auto">
              {t.send}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
