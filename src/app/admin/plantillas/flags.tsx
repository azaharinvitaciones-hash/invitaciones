"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { saveTemplateFlagsAction } from "../actions";

export function TemplateFlags({ code, isActive, showOnLanding, programmed }: { code: string; isActive: boolean; showOnLanding: boolean; programmed: boolean }) {
  const [active, setActive] = useState(isActive);
  const [landing, setLanding] = useState(showOnLanding);
  const [pending, start] = useTransition();
  const save = (a: boolean, l: boolean) =>
    start(async () => {
      const r = await saveTemplateFlagsAction(code, a, l);
      if (r.ok) {
        setActive(a);
        setLanding(l);
      } else toast.error(r.error);
    });
  return (
    <div className="space-y-1 text-sm">
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={active} disabled={pending || (!programmed && !active)} onChange={(e) => save(e.target.checked, landing)} />
        Activa (se puede elegir)
      </label>
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={landing} disabled={pending} onChange={(e) => save(active, e.target.checked)} />
        Mostrar en la landing
      </label>
    </div>
  );
}
