"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ComponentType } from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import {
  Armchair,
  ChevronRight,
  ClipboardCheck,
  Ellipsis,
  House,
  Images,
  MailOpen,
  MessageCircleHeart,
  PencilLine,
  Users,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { getMessages } from "@/i18n";

type Tab = { href: string; label: string; icon: ComponentType<{ className?: string }>; exact?: boolean };

/**
 * Navegación del panel. En el teléfono es una barra fija abajo, al alcance del pulgar:
 * las cuatro secciones de uso diario y "Más" abre una hoja con el resto.
 * Desde md se muestran todas como pestañas bajo el título.
 */
export function PanelTabs({ slug }: { slug: string }) {
  const pathname = usePathname();
  const t = getMessages().panel.nav;
  const base = `/panel/${slug}`;
  const primary: Tab[] = [
    { href: base, label: t.summary, icon: House, exact: true },
    { href: `${base}/invitados`, label: t.guests, icon: Users },
    { href: `${base}/mensajes`, label: t.messages, icon: MessageCircleHeart },
    { href: `${base}/lista-final`, label: t.finalList, icon: ClipboardCheck },
  ];
  const secondary: Tab[] = [
    { href: `${base}/invitacion`, label: t.invitation, icon: MailOpen },
    { href: `${base}/solicitudes`, label: t.requests, icon: PencilLine },
    { href: `${base}/mesas`, label: t.tables, icon: Armchair },
    { href: `${base}/album`, label: t.album, icon: Images },
  ];
  const isActive = (tab: Tab) => (tab.exact ? pathname === tab.href : pathname.startsWith(tab.href));
  const moreActive = secondary.some(isActive);

  return (
    <>
      {/* Escritorio y tableta: pestañas bajo el título. */}
      <nav aria-label="Secciones" className="hidden gap-1 border-b md:flex">
        {[...primary, ...secondary].map((tab) => {
          const active = isActive(tab);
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

      {/* Teléfono: barra inferior fija. */}
      <nav
        aria-label="Secciones"
        className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-18px_36px_-28px_rgb(31_39_28/0.5)] backdrop-blur md:hidden"
      >
        <ul className="mx-auto grid max-w-md grid-cols-5">
          {primary.map((tab) => (
            <li key={tab.href}>
              <BarItem href={tab.href} label={tab.label} icon={tab.icon} active={isActive(tab)} />
            </li>
          ))}
          <li>
            <MoreSheet items={secondary} isActive={isActive} active={moreActive} />
          </li>
        </ul>
      </nav>
    </>
  );
}

function BarItem({ href, label, icon: Icon, active }: { href: string; label: string; icon: Tab["icon"]; active: boolean }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex h-16 flex-col items-center justify-center gap-1 text-[0.7rem] leading-none transition-colors active:bg-secondary/60",
        active ? "font-medium text-primary" : "text-muted-foreground",
      )}
    >
      <span aria-hidden className={cn("absolute inset-x-5 top-0 h-0.5 rounded-full bg-primary transition-opacity", active ? "opacity-100" : "opacity-0")} />
      <Icon className={cn("size-[1.35rem]", active && "stroke-[2.2]")} />
      <span className="max-w-full truncate px-0.5">{label}</span>
    </Link>
  );
}

function MoreSheet({ items, isActive, active }: { items: Tab[]; isActive: (t: Tab) => boolean; active: boolean }) {
  const t = getMessages().panel.nav;
  const [open, setOpen] = useState(false);
  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Trigger
        className={cn(
          "relative flex h-16 w-full flex-col items-center justify-center gap-1 text-[0.7rem] leading-none transition-colors active:bg-secondary/60",
          active ? "font-medium text-primary" : "text-muted-foreground",
        )}
      >
        <span aria-hidden className={cn("absolute inset-x-5 top-0 h-0.5 rounded-full bg-primary transition-opacity", active ? "opacity-100" : "opacity-0")} />
        <Ellipsis className="size-[1.35rem]" aria-hidden />
        {t.more}
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-bosque/30 duration-200 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
        <DialogPrimitive.Content
          className="fixed inset-x-0 bottom-0 z-50 rounded-t-lg border-t bg-background pb-[max(1rem,env(safe-area-inset-bottom))] shadow-[0_-34px_60px_-34px_rgb(31_39_28/0.6)] outline-none duration-300 ease-out data-open:animate-in data-open:slide-in-from-bottom data-closed:animate-out data-closed:slide-out-to-bottom data-closed:duration-200"
        >
          <div aria-hidden className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-input" />
          <div className="flex items-center justify-between px-5 pt-3 pb-2">
            <DialogPrimitive.Title className="font-heading text-2xl leading-tight font-medium">{t.moreTitle}</DialogPrimitive.Title>
            <DialogPrimitive.Close className="-mr-2 inline-flex size-11 items-center justify-center rounded-md text-muted-foreground active:bg-secondary">
              <X className="size-5" aria-hidden />
              <span className="sr-only">{t.close}</span>
            </DialogPrimitive.Close>
          </div>
          <DialogPrimitive.Description className="sr-only">{t.moreTitle}</DialogPrimitive.Description>
          <ul className="divide-y border-y">
            {items.map(({ href, label, icon: Icon, ...rest }) => {
              const current = isActive({ href, label, icon: Icon, ...rest });
              return (
                <li key={href}>
                  <Link
                    href={href}
                    onClick={() => setOpen(false)}
                    aria-current={current ? "page" : undefined}
                    className={cn("flex min-h-14 items-center gap-4 px-5 text-base active:bg-secondary/60", current && "font-medium text-primary")}
                  >
                    <Icon className="size-5 shrink-0 text-salvia" />
                    <span className="flex-1">{label}</span>
                    <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
