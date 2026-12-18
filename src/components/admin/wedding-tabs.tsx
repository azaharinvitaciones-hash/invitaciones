"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { getMessages } from "@/i18n";

export function WeddingTabs({ id }: { id: string }) {
  const pathname = usePathname();
  const t = getMessages().admin.wedding.tabs;
  const base = `/admin/bodas/${id}`;
  const ref = useRef<HTMLElement>(null);
  // Con doce secciones la fila se desplaza: la pestaña activa siempre queda a la vista.
  useEffect(() => {
    ref.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [pathname]);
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
    <nav
      ref={ref}
      aria-label="Secciones de la boda"
      className="sticky top-[6.5rem] z-20 -mx-4 flex overflow-x-auto border-b bg-background/95 px-4 backdrop-blur [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:top-0 lg:mx-0 lg:px-0"
    >
      {tabs.map((tab) => {
        const active = tab.exact ? pathname === tab.href : pathname.startsWith(tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "-mb-px shrink-0 border-b-2 px-3 py-3 text-sm transition-colors",
              active ? "border-primary font-medium text-foreground" : "border-transparent text-muted-foreground hover:border-input hover:text-foreground",
            )}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
