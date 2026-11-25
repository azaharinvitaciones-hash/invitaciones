import { asSystem } from "@/lib/db";
import { isSupabaseConfigured } from "@/lib/env";
import { getMessages } from "@/i18n";
import { devSignIn } from "./dev-actions";

/** Selector de usuarios de prueba (base local, o Supabase con DEV_LOGIN=1). SOLO PRUEBAS. */
export async function DevLogin({ next }: { next?: string }) {
  const rows = await asSystem((tx) =>
    tx.query<{ id: string; email: string; full_name: string | null; role: "super_admin" | "staff" | "client"; weddings: string | null }>(`
    select p.id, p.email, p.full_name, p.role::text as role,
           (select string_agg(w.display_title, ', ') from public.wedding_members m join public.weddings w on w.id = m.wedding_id where m.user_id = p.id) as weddings
    from public.profiles p where p.is_active order by p.role, p.email`),
  );
  const t = getMessages();
  return (
    <div className="space-y-3">
      <p className="rounded-lg bg-muted p-3 text-sm text-muted-foreground">
        {isSupabaseConfigured
          ? "Modo de pruebas (DEV_LOGIN): entra eligiendo un perfil. Desactívalo antes de lanzar."
          : "Modo local sin Supabase: entra como un usuario de prueba."}
      </p>
      {rows.map((u) => (
        <form key={u.id} action={devSignIn}>
          <input type="hidden" name="user_id" value={u.id} />
          <input type="hidden" name="next" value={next ?? ""} />
          <button type="submit" className="w-full rounded-xl border bg-card p-3 text-left hover:bg-accent">
            <span className="block font-medium">
              {u.full_name ?? u.email} · {t.roles[u.role]}
            </span>
            <span className="block text-xs text-muted-foreground">
              {u.email}
              {u.weddings ? ` · ${u.weddings}` : ""}
            </span>
          </button>
        </form>
      ))}
    </div>
  );
}
