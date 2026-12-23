import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { withUser } from "@/lib/db";
import { getMessages } from "@/i18n";

// Depende de la sesión: siempre por request.
export const instant = false;

/** La pareja casi siempre tiene una sola boda: la llevamos directo. */
export default async function PanelIndexPage() {
  const t = getMessages();
  const user = await requireUser("/panel");
  const data = await withUser(user.id, (tx) =>
    tx.query<{ slug: string; display_title: string | null; partner_1_name: string; partner_2_name: string | null }>(
      `select slug, display_title, partner_1_name, partner_2_name from public.weddings order by event_at`,
    ),
  );

  if (data?.length === 1) redirect(`/panel/${data[0]!.slug}`);

  return (
    <section className="mx-auto max-w-md space-y-4">
      <h1 className="font-heading text-3xl leading-tight font-medium">{t.panel.chooseWedding}</h1>
      {!data?.length ? (
        <p className="text-muted-foreground">{t.panel.noWeddings}</p>
      ) : (
        <ul className="space-y-2">
          {data.map((w) => (
            <li key={w.slug}>
              <Link href={`/panel/${w.slug}`} className="flex min-h-14 items-center rounded-lg border bg-card px-4 transition-colors hover:bg-secondary/50">
                {w.display_title ?? [w.partner_1_name, w.partner_2_name].filter(Boolean).join(" & ")}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
