/**
 * Crea los usuarios de prueba en Supabase Auth y los asigna a las bodas del seed.
 *   npm run seed:users
 * Requiere en .env.local: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, SEED_ADMIN_EMAIL.
 * Opcionales: SEED_STAFF_EMAIL, SEED_CLIENT_A_EMAIL, SEED_CLIENT_B_EMAIL.
 * Es idempotente: si el usuario existe, solo ajusta rol y membresías.
 */
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";

config({ path: ".env.local" });

const WEDDING_A = "11111111-1111-4111-8111-111111111111";
const WEDDING_B = "22222222-2222-4222-8222-222222222222";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SECRET_KEY en .env.local");
const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

type Role = "super_admin" | "staff" | "client";

async function ensureUser(email: string, role: Role): Promise<string> {
  const { data: list, error: listError } = await admin.auth.admin.listUsers({ perPage: 1000 });
  if (listError) throw listError;
  let user = list.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
  if (!user) {
    const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true, app_metadata: { role } });
    if (error) throw error;
    user = data.user;
  }
  const { error } = await admin.from("profiles").update({ role, is_active: true }).eq("id", user.id);
  if (error) throw error;
  return user.id;
}

async function addMember(weddingId: string, userId: string, memberRole: "client" | "staff") {
  const { error } = await admin
    .from("wedding_members")
    .upsert({ wedding_id: weddingId, user_id: userId, member_role: memberRole }, { onConflict: "wedding_id,user_id" });
  if (error) throw error;
}

async function main() {
  const adminEmail = process.env.SEED_ADMIN_EMAIL;
  if (!adminEmail) throw new Error("Falta SEED_ADMIN_EMAIL en .env.local");

  console.log(`super admin: ${adminEmail}`);
  await ensureUser(adminEmail, "super_admin");

  if (process.env.SEED_STAFF_EMAIL) {
    const id = await ensureUser(process.env.SEED_STAFF_EMAIL, "staff");
    await addMember(WEDDING_A, id, "staff");
    console.log(`staff (boda A): ${process.env.SEED_STAFF_EMAIL}`);
  }
  if (process.env.SEED_CLIENT_A_EMAIL) {
    const id = await ensureUser(process.env.SEED_CLIENT_A_EMAIL, "client");
    await addMember(WEDDING_A, id, "client");
    console.log(`pareja (boda A · Valentina & Andrés): ${process.env.SEED_CLIENT_A_EMAIL}`);
  }
  if (process.env.SEED_CLIENT_B_EMAIL) {
    const id = await ensureUser(process.env.SEED_CLIENT_B_EMAIL, "client");
    await addMember(WEDDING_B, id, "client");
    console.log(`pareja (boda B · Mariana & Diego): ${process.env.SEED_CLIENT_B_EMAIL}`);
  }

  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const { data: groups } = await admin
    .from("guest_groups")
    .select("display_name, token")
    .eq("wedding_id", WEDDING_A)
    .in("display_name", ["Familia Pérez", "Familia Ríos Martínez", "Laura y Sebastián"]);
  console.log("\nEnlaces de invitación de prueba (la página llega en la fase 2):");
  for (const g of groups ?? []) console.log(`  ${g.display_name}: ${site}/i/${g.token}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
