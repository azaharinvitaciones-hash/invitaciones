import { Suspense, type ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";
import { AdminShell, AdminShellSkeleton } from "@/components/admin/admin-shell";
import { requireStaff } from "@/lib/auth/session";

// Toda el área depende de la sesión: se renderiza por request.
export const instant = false;

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <Suspense fallback={<AdminShellSkeleton />}>
      <AdminGate>{children}</AdminGate>
    </Suspense>
  );
}

async function AdminGate({ children }: { children: ReactNode }) {
  // La configuración global (paquetes, plantillas, países, auditoría) solo la ve el super admin.
  const user = await requireStaff();
  return (
    <AdminShell user={user}>
      {children}
      <Toaster position="top-center" />
    </AdminShell>
  );
}
