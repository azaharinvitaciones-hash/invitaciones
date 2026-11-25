import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSessionUser, homeFor } from "@/lib/auth/session";
import { getMessages } from "@/i18n";

/** Después de entrar: envía a cada rol a su espacio. */
export default function InicioPage() {
  return (
    <Suspense fallback={<p className="p-8 text-center text-muted-foreground">{getMessages().common.loading}</p>}>
      <RedirectByRole />
    </Suspense>
  );
}

async function RedirectByRole(): Promise<never> {
  const user = await getSessionUser();
  if (!user) redirect("/login?error=acceso");
  redirect(homeFor(user.role));
}
