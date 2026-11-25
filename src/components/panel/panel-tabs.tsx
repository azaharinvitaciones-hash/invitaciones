"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { getMessages } from "@/i18n";

export function PanelTabs({ slug }: { slug: string }) {
  const pathname = usePathname();
  const t = getMessages().panel.nav;
  const base = `/panel/${slug}`;
  const tabs = [
    { href: base, label: t.summary, exact: true },
    { href: `${base}/invitados`, label: t.guests },
    { href: `${base}/mensajes`, label: t.messages },
    { href: `${base}/lista-final`, label: t.finalList },
    { href: `${base}/invitacion`, label: t.invitation },
    { href: `${base}/solicitudes`, label: t.requests },
    { href: `${base}/mesas`, label: t.tables },
    { href: `${base}/album`, label: t.album },
  ];
  return (
    <nav aria-label="Secciones" className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
      {tabs.map((tab) => {
        const active = tab.exact ? pathname === tab.href : pathname.startsWith(tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "shrink-0 rounded-full px-4 py-2 text-sm transition-colors",
              active ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:text-foreground",
            )}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
