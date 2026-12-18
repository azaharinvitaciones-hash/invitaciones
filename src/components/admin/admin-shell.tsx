import type { ReactNode } from "react";
import { LogOut } from "lucide-react";
import { BrandMark } from "@/components/shared/brand";
import { getMessages } from "@/i18n";
import type { SessionUser } from "@/lib/auth/session";
import { AdminMobileNav, AdminSidebarNav, NewWeddingLink } from "./admin-nav";

/**
 * Marco del área de staff: barra lateral fija en escritorio (grupos Operación / Configuración)
 * y barra superior con una fila desplazable en pantallas pequeñas.
 */
export function AdminShell({ user, children }: { user: SessionUser; children: ReactNode }) {
  const t = getMessages();
  const isSuperAdmin = user.role === "super_admin";
  const name = user.fullName ?? user.email ?? "";
  return (
    <div className="flex min-h-full flex-1 flex-col lg:flex-row">
      {/* Escritorio */}
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r bg-card lg:flex">
        <div className="px-5 pt-4 pb-5">
          <BrandMark href="/admin" />
        </div>
        <div className="px-3 pb-6">
          <NewWeddingLink />
        </div>
        <div className="flex-1 overflow-y-auto px-3">
          <AdminSidebarNav isSuperAdmin={isSuperAdmin} />
        </div>
        <div className="flex items-center gap-2 border-t px-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium" title={name}>
              {name}
            </p>
            <p className="text-xs text-muted-foreground">{t.roles[user.role]}</p>
          </div>
          <form action="/auth/signout" method="post">
            <button
              type="submit"
              title={t.common.signOut}
              aria-label={t.common.signOut}
              className="inline-flex size-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              <LogOut className="size-4" aria-hidden />
            </button>
          </form>
        </div>
      </aside>

      {/* Móvil y tableta */}
      <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur lg:hidden">
        <div className="flex h-14 items-center gap-3 px-4 sm:px-6">
          <BrandMark href="/admin" className="text-[1.15rem]" />
          <div className="ml-auto flex items-center gap-1">
            <NewWeddingLink compact />
            <form action="/auth/signout" method="post">
              <button
                type="submit"
                title={t.common.signOut}
                aria-label={t.common.signOut}
                className="inline-flex size-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              >
                <LogOut className="size-4" aria-hidden />
              </button>
            </form>
          </div>
        </div>
        <AdminMobileNav isSuperAdmin={isSuperAdmin} />
      </header>

      <main className="w-full min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
        <div className="mx-auto w-full max-w-[76rem]">{children}</div>
      </main>
    </div>
  );
}

/** Esqueleto mientras se valida la sesión: misma estructura, sin contenido. */
export function AdminShellSkeleton() {
  return (
    <div className="flex min-h-full flex-1 flex-col lg:flex-row" aria-busy="true" aria-label={getMessages().common.loading}>
      <div className="hidden h-dvh w-60 shrink-0 border-r bg-card lg:block" />
      <div className="h-[6.5rem] border-b lg:hidden" />
      <div className="w-full flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
        <div className="mx-auto max-w-[76rem] space-y-4">
          <div className="h-9 w-56 animate-pulse rounded-md bg-muted" />
          <div className="h-4 w-80 max-w-full animate-pulse rounded bg-muted" />
          <div className="h-64 animate-pulse rounded-xl bg-muted/60" />
        </div>
      </div>
    </div>
  );
}
