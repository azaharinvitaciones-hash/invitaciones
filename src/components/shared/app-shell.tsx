import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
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
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-6 px-4 sm:px-6">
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
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden text-sm text-muted-foreground sm:inline">
              {user.fullName ?? user.email} · {t.roles[user.role]}
            </span>
            <form action="/auth/signout" method="post">
              <Button type="submit" variant="ghost" size="sm">
                {t.common.signOut}
              </Button>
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
    <div className="flex min-h-full flex-1 flex-col" aria-busy="true">
      <div className="h-16 border-b" />
      <p className="p-8 text-center text-muted-foreground">{getMessages().common.loading}</p>
    </div>
  );
}
