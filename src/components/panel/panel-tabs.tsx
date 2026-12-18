"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { getMessages } from "@/i18n";

export function PanelTabs({ slug }: { slug: string }) {
  const pathname = usePathname();
  const t = getMessages().panel.nav;
  const base = `/panel/${slug}`;
  const ref = useRef<HTMLElement>(null);
  // En el teléfono la fila se desplaza: la sección activa siempre queda a la vista.
  useEffect(() => {
    ref.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [pathname]);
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
    <nav ref={ref} aria-label="Secciones" className="-mx-4 flex gap-1 overflow-x-auto border-b px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
      {tabs.map((tab) => {
        const active = tab.exact ? pathname === tab.href : pathname.startsWith(tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "-mb-px flex min-h-11 shrink-0 items-center border-b-2 px-3 text-sm transition-colors",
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
