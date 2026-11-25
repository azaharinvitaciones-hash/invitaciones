import "server-only";
import { requireStaff, type SessionUser } from "@/lib/auth/session";
import { dbErrorCode, withUser, type Tx } from "@/lib/db";
import { getMessages } from "@/i18n";

export type ActionResult<T = null> = { ok: true; data: T } | { ok: false; error: string };

/** Ejecuta una operación del admin como el usuario del staff (RLS real) y traduce los errores. */
export async function staffAction<T>(fn: (tx: Tx, user: SessionUser) => Promise<T>): Promise<ActionResult<T>> {
  const user = await requireStaff();
  try {
    const data = await withUser(user.id, (tx) => fn(tx, user));
    return { ok: true, data };
  } catch (err) {
    const code = dbErrorCode(err);
    if (code === "UNKNOWN") console.error("[admin]", err);
    return { ok: false, error: errorText(code) };
  }
}

export function errorText(code: string): string {
  const e = getMessages().admin.errors as Record<string, string>;
  return e[code] ?? e.UNKNOWN!;
}
