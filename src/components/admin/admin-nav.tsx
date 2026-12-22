"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import {
  BarChart3,
  Globe2,
  Heart,
  Inbox,
  LayoutTemplate,
  MessageSquare,
  Package,
  Plus,
  ScrollText,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { getMessages } from "@/i18n";

type Item = { href: string; label: string; icon: LucideIcon; match: (p: string) => boolean };
type Group = { label: string; items: Item[] };

function useGroups(isSuperAdmin: boolean): Group[] {
  const t = getMessages().admin.nav;
  const operation: Item[] = [
    {
      href: "/admin",
      label: t.weddings,
      icon: Heart,
      // La ficha de una boda sigue siendo «Bodas»; «Nueva boda» tiene su propio botón.
      match: (p) => p === "/admin" || (p.startsWith("/admin/bodas/") && !p.startsWith("/admin/bodas/nueva")),
    },
    { href: "/admin/demos", label: t.demos, icon: Sparkles, match: (p) => p.startsWith("/admin/demos") },
    { href: "/admin/solicitudes", label: t.requestsShort, icon: Inbox, match: (p) => p.startsWith("/admin/solicitudes") },
    { href: "/admin/sin-asignar", label: t.unassigned, icon: MessageSquare, match: (p) => p.startsWith("/admin/sin-asignar") },
    { href: "/admin/metricas", label: "Métricas", icon: BarChart3, match: (p) => p.startsWith("/admin/metricas") },
  ];
  const config: Item[] = [
    { href: "/admin/planes", label: t.plans, icon: Package, match: (p) => p.startsWith("/admin/planes") },
    { href: "/admin/plantillas", label: t.templates, icon: LayoutTemplate, match: (p) => p.startsWith("/admin/plantillas") },
    { href: "/admin/paises", label: "Países", icon: Globe2, match: (p) => p.startsWith("/admin/paises") },
    { href: "/admin/auditoria", label: "Auditoría", icon: ScrollText, match: (p) => p.startsWith("/admin/auditoria") },
  ];
  return isSuperAdmin
    ? [
        { label: "Operación", items: operation },
        { label: "Configuración", items: config },
      ]
    : [{ label: "Operación", items: operation }];
}

/** Botón principal del área: crear una boda. */
export function NewWeddingLink({ compact = false }: { compact?: boolean }) {
  const pathname = usePathname();
  const label = getMessages().admin.nav.newWedding;
  const active = pathname.startsWith("/admin/bodas/nueva");
  return (
    <Link
      href="/admin/bodas/nueva"
      aria-current={active ? "page" : undefined}
      aria-label={compact ? label : undefined}
      className={cn(
        "inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90",
        compact ? "w-9 px-0" : "w-full",
      )}
    >
      <Plus className="size-4" aria-hidden />
      {!compact && label}
    </Link>
  );
}

/** Navegación lateral (escritorio): grupos con su rótulo y estado activo. */
export function AdminSidebarNav({ isSuperAdmin }: { isSuperAdmin: boolean }) {
  const pathname = usePathname();
  const groups = useGroups(isSuperAdmin);
  return (
    <nav aria-label="Principal" className="space-y-6">
      {groups.map((g) => (
        <div key={g.label} className="space-y-1">
          <p className="px-3 pb-1 text-xs font-medium text-muted-foreground">{g.label}</p>
          <ul className="space-y-0.5">
            {g.items.map((item) => {
              const active = item.match(pathname);
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex h-9 items-center gap-3 rounded-md px-3 text-sm transition-colors",
                      active
                        ? "bg-accent font-medium text-foreground"
                        : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                    )}
                  >
                    <Icon className={cn("size-4 shrink-0", active ? "text-foreground" : "text-salvia")} aria-hidden />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/** Navegación compacta (móvil y tableta): una fila desplazable; la sección activa queda a la vista. */
export function AdminMobileNav({ isSuperAdmin }: { isSuperAdmin: boolean }) {
  const pathname = usePathname();
  const items = useGroups(isSuperAdmin).flatMap((g) => g.items);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [pathname]);
  return (
    <div ref={ref} className="flex gap-1 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:px-6">
      {items.map((item) => {
        const active = item.match(pathname);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex h-9 shrink-0 items-center rounded-md px-3 text-sm transition-colors",
              active ? "bg-accent font-medium text-foreground" : "text-muted-foreground hover:bg-secondary hover:text-foreground",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </div>
  );
}
