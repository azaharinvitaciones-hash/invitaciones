import Link from "next/link";
import type { ReactNode } from "react";
import { LogOut } from "lucide-react";
import { BrandMark } from "@/components/shared/brand";
import { getMessages } from "@/i18n";
import type { SessionUser } from "@/lib/auth/session";

export type NavItem = { href: string; label: string };

export function AppShell({
  user,
  nav,
  home,
  children,
}: {
  user: SessionUser;
  nav: NavItem[];
  home: string;
  children: ReactNode;
}) {
  const t = getMessages();
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-6 px-4 sm:h-16 sm:px-6">
          <BrandMark href={home} />
          <nav aria-label="Principal" className="hidden gap-1 md:flex">
            {nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex min-w-0 items-center gap-2">
            <span className="hidden max-w-[16rem] truncate text-sm text-muted-foreground sm:inline" title={user.email ?? undefined}>
              {user.fullName ?? user.email}
              {user.role !== "client" && ` · ${t.roles[user.role]}`}
            </span>
            <form action="/auth/signout" method="post">
              <button
                type="submit"
                className="inline-flex h-10 items-center gap-2 rounded-md px-3 text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              >
                <LogOut className="size-4" aria-hidden />
                <span className="hidden sm:inline">{t.common.signOut}</span>
                <span className="sr-only sm:hidden">{t.common.signOut}</span>
              </button>
            </form>
          </div>
        </div>
        {nav.length > 1 && (
          <nav aria-label="Principal" className="flex gap-1 overflow-x-auto px-4 pb-2 md:hidden">
            {nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="shrink-0 rounded-full border px-3 py-1.5 text-sm text-muted-foreground"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        )}
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}

export function ShellSkeleton() {
  return (
    <div className="flex min-h-full flex-1 flex-col" aria-busy="true" aria-label={getMessages().common.loading}>
      <div className="h-14 border-b sm:h-16" />
      <div className="mx-auto w-full max-w-6xl space-y-4 px-4 py-8 sm:px-6">
        <div className="h-10 w-64 max-w-full animate-pulse rounded-md bg-muted" />
        <div className="h-11 animate-pulse rounded-md bg-muted/70" />
        <div className="h-48 animate-pulse rounded-xl bg-muted/60" />
      </div>
    </div>
  );
}
