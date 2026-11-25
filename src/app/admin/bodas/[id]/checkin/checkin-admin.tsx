"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { setCheckinPinAction } from "@/app/admin/actions";

export function PinSetter({ weddingId, hasPin }: { weddingId: string; hasPin: boolean }) {
  const [pin, setPin] = useState("");
  const [pending, start] = useTransition();
  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await setCheckinPinAction(weddingId, pin);
          if (r.ok) {
            toast.success("PIN guardado");
            setPin("");
          } else toast.error(r.error);
        });
      }}
    >
      <Input inputMode="numeric" maxLength={8} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} placeholder={hasPin ? "Nuevo PIN (4–8 dígitos)" : "PIN (4–8 dígitos)"} aria-label="PIN de check-in" />
      <Button type="submit" disabled={pin.length < 4 || pending}>
        Guardar PIN
      </Button>
    </form>
  );
}
