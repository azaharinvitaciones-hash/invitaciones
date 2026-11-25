import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { Toaster } from "@/components/ui/sonner";
import { AppShell, ShellSkeleton } from "@/components/shared/app-shell";
import { requireUser } from "@/lib/auth/session";

export const instant = false;

export default function PanelLayout({ children }: LayoutProps<"/panel">) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <PanelGate>{children}</PanelGate>
    </Suspense>
  );
}

async function PanelGate({ children }: { children: ReactNode }) {
  const user = await requireUser("/panel");
  if (user.role !== "client") redirect("/admin");
  return (
    <AppShell user={user} nav={[]} home="/panel">
      {children}
      <Toaster position="top-center" />
    </AppShell>
  );
}
