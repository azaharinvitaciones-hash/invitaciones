"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PhoneCountrySelect } from "@/components/admin/phone-country-select";
import { getMessages } from "@/i18n";
import { clientSaveGroupAction } from "@/app/panel/actions";

type Group = { id: string; display_name: string; phone_e164: string | null; seats_allocated: number; tags: string[] };

/** Alta/edición de invitados por la pareja (solo con el permiso activado por el equipo). */
export function ClientGroupDialog({ weddingId, country, group }: { weddingId: string; country: string; group?: Group }) {
  const t = getMessages();
  const f = t.admin.guests.form;
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="min-h-11" variant={group ? "outline" : "default"}>
          {group ? t.panel.guests.edit : t.panel.guests.add}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{group ? t.panel.guests.edit : t.panel.guests.add}</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            start(async () => {
              const r = await clientSaveGroupAction(weddingId, {
                id: group?.id,
                displayName: fd.get("displayName"),
                phone: fd.get("phone"),
                phoneCountry: fd.get("phoneCountry"),
                email: "",
                seats: fd.get("seats"),
                people: [],
                tags: String(fd.get("tags") ?? "").split(",").map((x) => x.trim()).filter(Boolean),
                internalNotes: "",
              });
              if (r.ok) {
                toast.success(t.admin.guests.saved);
                setOpen(false);
              } else toast.error(r.error);
            });
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="cg-name">{f.displayName}</Label>
            <Input id="cg-name" name="displayName" required defaultValue={group?.display_name} className="h-11" />
            <p className="text-xs text-muted-foreground">{f.displayNameHint}</p>
          </div>
          <div className="grid grid-cols-[1fr_6rem] gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="cg-phone">{f.phone}</Label>
              <Input id="cg-phone" name="phone" type="tel" defaultValue={group?.phone_e164 ?? ""} className="h-11" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cg-seats">{f.seats}</Label>
              <Input id="cg-seats" name="seats" type="number" min={1} max={50} required defaultValue={group?.seats_allocated ?? 2} className="h-11" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cg-country">{f.phoneCountry}</Label>
            <PhoneCountrySelect id="cg-country" name="phoneCountry" defaultValue={country} className="h-11" />
            <p className="text-xs text-muted-foreground">{f.phoneCountryHint}</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cg-tags">{f.tags}</Label>
            <Input id="cg-tags" name="tags" defaultValue={group?.tags.join(", ")} className="h-11" />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={pending} className="min-h-11">
              {f.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
