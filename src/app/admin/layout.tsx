import { Suspense, type ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";
import { AppShell, ShellSkeleton, type NavItem } from "@/components/shared/app-shell";
import { requireStaff } from "@/lib/auth/session";
import { getMessages } from "@/i18n";

// Toda el área depende de la sesión: se renderiza por request.
export const instant = false;

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <AdminGate>{children}</AdminGate>
    </Suspense>
  );
}

async function AdminGate({ children }: { children: ReactNode }) {
  const user = await requireStaff();
  const t = getMessages().admin.nav;
  const nav: NavItem[] = [
    { href: "/admin", label: t.weddings },
    { href: "/admin/bodas/nueva", label: t.newWedding },
    { href: "/admin/demos", label: t.demos },
    { href: "/admin/solicitudes", label: t.requestsShort },
    { href: "/admin/metricas", label: "Métricas" },
    // Configuración global y facturación: solo super admin
    ...(user.role === "super_admin"
      ? [
          { href: "/admin/planes", label: t.plans },
          { href: "/admin/plantillas", label: t.templates },
          { href: "/admin/paises", label: "Países" },
          { href: "/admin/auditoria", label: "Auditoría" },
        ]
      : []),
  ];
  return (
    <AppShell user={user} nav={nav} home="/admin">
      {children}
      <Toaster position="top-center" />
    </AppShell>
  );
}
