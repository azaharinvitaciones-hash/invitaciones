import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Título de cada sección del panel: mismo tamaño, ritmo y lugar para la acción en todas. */
export function PanelPageHeader({ title, description, action }: { title: string; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
      <div className="space-y-1">
        <h2 className="font-heading text-3xl leading-tight font-medium text-balance">{title}</h2>
        {description && <p className="max-w-2xl text-pretty text-muted-foreground">{description}</p>}
      </div>
      {action && <div className="flex shrink-0 gap-2 [&>*]:flex-1 sm:[&>*]:flex-none">{action}</div>}
    </div>
  );
}

/** Estado vacío del panel (lista sin datos o filtros sin resultados). */
export function PanelEmpty({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn("rounded-lg border border-dashed border-input bg-card/60 px-6 py-10 text-center text-pretty text-muted-foreground", className)}>
      {children}
    </p>
  );
}

/** Contenedor de bloque del panel (reemplaza Card: sin doble relleno y con el radio del sistema). */
export function PanelBlock({ title, children, className }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn("space-y-3 rounded-lg border bg-card px-4 py-4 sm:px-6 sm:py-5", className)}>
      {title && <h3 className="font-heading text-xl leading-tight font-medium">{title}</h3>}
      {children}
    </section>
  );
}
