"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { anonymizeGuestsAction } from "@/app/admin/actions";

/** Privacidad: anonimizar datos personales de los invitados (a solicitud). Irreversible. */
export function AnonymizeGuests({ weddingId }: { weddingId: string }) {
  const [text, setText] = useState("");
  const [pending, start] = useTransition();
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-destructive">Anonimizar invitados</p>
      <p className="text-xs text-muted-foreground">
        Borra nombres, teléfonos, correos, alergias y mensajes. Se conservan los conteos para las métricas. No se puede deshacer.
      </p>
      <div className="flex gap-2">
        <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Escribe ANONIMIZAR" aria-label="Confirmación" />
        <Button
          variant="destructive"
          disabled={pending || text.trim().toUpperCase() !== "ANONIMIZAR"}
          onClick={() =>
            start(async () => {
              const r = await anonymizeGuestsAction(weddingId, text);
              if (r.ok) toast.success(`${r.data} invitaciones anonimizadas`);
              else toast.error(r.error);
            })
          }
        >
          Anonimizar
        </Button>
      </div>
    </div>
  );
}
