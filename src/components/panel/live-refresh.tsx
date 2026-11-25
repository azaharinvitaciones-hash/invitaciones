"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

/**
 * Mantiene el panel al día sin recargar:
 *  - Con Supabase: Realtime (postgres_changes, respeta RLS) → refresca la página.
 *  - Sin Supabase (local): consulta la "versión" de los datos cada 1,5 s.
 * En ambos casos el refresco re-renderiza los Server Components con datos frescos.
 */
export function LiveRefresh({ weddingId, realtime }: { weddingId: string; realtime: boolean }) {
  const router = useRouter();
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const schedule = () => {
      if (pending.current) clearTimeout(pending.current);
      pending.current = setTimeout(() => router.refresh(), 250);
    };

    if (realtime) {
      let cleanup = () => {};
      void (async () => {
        const { getBrowserClient } = await import("@/lib/supabase/browser");
        const supabase = getBrowserClient();
        const channel = supabase.channel(`boda-${weddingId}`);
        for (const table of ["rsvps", "guest_groups", "invitation_views", "change_requests", "messages"]) {
          channel.on("postgres_changes", { event: "*", schema: "public", table, filter: `wedding_id=eq.${weddingId}` }, schedule);
        }
        channel.on("postgres_changes", { event: "UPDATE", schema: "public", table: "weddings", filter: `id=eq.${weddingId}` }, schedule);
        channel.subscribe();
        cleanup = () => void supabase.removeChannel(channel);
      })();
      return () => cleanup();
    }

    let last: string | null | undefined;
    let stopped = false;
    const tick = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch(`/api/bodas/${weddingId}/version`, { cache: "no-store" });
        const { v } = (await res.json()) as { v: string | null };
        if (last !== undefined && v !== last) schedule();
        last = v;
      } catch {
        /* sin conexión: se reintenta */
      }
    };
    void tick();
    const id = setInterval(() => !stopped && void tick(), 1500);
    return () => {
      stopped = true;
      clearInterval(id);
    };
  }, [weddingId, realtime, router]);

  return null;
}
