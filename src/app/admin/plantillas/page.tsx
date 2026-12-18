import type { Metadata } from "next";
import { requireSuperAdmin } from "@/lib/auth/session";
import { withUser } from "@/lib/db";
import { getTemplate } from "@/invitation/templates/registry";
import { PageHeader } from "@/components/admin/page-header";
import { TemplateFlags } from "./flags";

// Depende de la sesión: siempre por request.
export const instant = false;
export const metadata: Metadata = { title: "Plantillas" };

/** Catálogo de plantillas: el diseño es código; aquí se activan y se eligen las que salen en la landing. */
export default async function TemplatesPage() {
  const user = await requireSuperAdmin();
  const rows = await withUser(user.id, (tx) =>
    tx.query<{ code: string; name: string; description: string | null; event_type: string; is_active: boolean; show_on_landing: boolean; palettes: { key: string; colors: Record<string, string> }[] }>(
      `select code, name, description, event_type::text, is_active, show_on_landing, palettes from public.templates order by sort`,
    ),
  );
  return (
    <section className="space-y-6">
      <PageHeader
        title="Plantillas"
        description="Solo se pueden activar las plantillas ya programadas. Las que marques para la landing aparecen en «Tú eliges el estilo»."
      />
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {rows.map((t) => {
          const programmed = getTemplate(t.code).code === t.code;
          return (
            <li key={t.code} className={`flex flex-col gap-3 rounded-xl border bg-card p-4 ${programmed ? "" : "border-dashed bg-card/50"}`}>
              <div className="flex gap-1">
                {(t.palettes[0] ? Object.values(t.palettes[0].colors).slice(0, 4) : []).map((c, i) => (
                  <span key={`${i}-${c}`} className="size-6 rounded-full border" style={{ background: c }} />
                ))}
              </div>
              <div>
                <p className="font-heading text-2xl leading-tight font-medium">{t.name}</p>
                <p className="text-xs text-muted-foreground">
                  {t.event_type === "boda" ? "Boda" : "15 años"} · {programmed ? "Programada" : "Por programar"}
                </p>
                {t.description && <p className="mt-1 text-sm text-muted-foreground">{t.description}</p>}
              </div>
              <div className="mt-auto border-t pt-3">
                <TemplateFlags code={t.code} isActive={t.is_active} showOnLanding={t.show_on_landing} programmed={programmed} />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
