import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Encabezado común de cada pantalla del admin: título, contexto y acciones a la derecha. */
export function PageHeader({
  title,
  description,
  actions,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("flex flex-wrap items-end justify-between gap-x-6 gap-y-3", className)}>
      <div className="min-w-0 space-y-1">
        <h1 className="font-heading text-3xl leading-tight font-medium sm:text-4xl">{title}</h1>
        {description && <p className="max-w-[65ch] text-sm text-muted-foreground sm:text-base">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

/** Estado vacío que explica qué va a aparecer y, si aplica, cómo empezar. */
export function EmptyState({
  title,
  children,
  action,
  className,
}: {
  title: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("rounded-xl border border-dashed border-input bg-card/60 px-6 py-10 text-center", className)}>
      <p className="font-heading text-xl font-medium">{title}</p>
      {children && <p className="mx-auto mt-1 max-w-[52ch] text-sm text-muted-foreground">{children}</p>}
      {action && <div className="mt-4 flex justify-center gap-2">{action}</div>}
    </div>
  );
}

/** Rótulo de sección dentro de una pantalla. */
export function SectionTitle({ children, className }: { children: ReactNode; className?: string }) {
  return <h2 className={cn("font-heading text-2xl leading-tight font-medium", className)}>{children}</h2>;
}

/** Clase de los <select> nativos: misma altura, borde y foco que <Input>. */
export const nativeSelect =
  "h-9 w-full min-w-0 rounded-lg border border-input bg-background px-2.5 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50";
