"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { getMessages } from "@/i18n";

export function WeddingTabs({ id }: { id: string }) {
  const pathname = usePathname();
  const t = getMessages().admin.wedding.tabs;
  const base = `/admin/bodas/${id}`;
  const tabs = [
    { href: base, label: t.summary, exact: true },
    { href: `${base}/contenido`, label: t.content },
    { href: `${base}/invitados`, label: t.guests, exact: true },
    { href: `${base}/invitados/importar`, label: t.import },
    { href: `${base}/envios`, label: t.sends },
    { href: `${base}/recordatorios`, label: t.reminders },
    { href: `${base}/bandeja`, label: t.inbox },
    { href: `${base}/mesas`, label: "Mesas" },
    { href: `${base}/checkin`, label: "Check-in" },
    { href: `${base}/album`, label: "Álbum" },
    { href: `${base}/auditoria`, label: "Auditoría" },
    { href: `${base}/solicitudes`, label: t.requests },
  ];
  return (
    <nav aria-label="Secciones de la boda" className="flex gap-1 overflow-x-auto border-b">
      {tabs.map((tab) => {
        const active = tab.exact ? pathname === tab.href : pathname.startsWith(tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "shrink-0 border-b-2 px-4 py-2 text-sm",
              active ? "border-primary font-medium" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
