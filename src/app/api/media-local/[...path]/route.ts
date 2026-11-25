import { cookies } from "next/headers";
import { usingLocalDb } from "@/lib/invitation/backend";
import { contentTypeFor, isAlbumPath, readLocalMedia, writeLocalMedia } from "@/lib/media/storage";

/** SOLO desarrollo local: sirve y recibe archivos de .data/media (en producción lo hace Supabase Storage). */
export async function GET(_req: Request, ctx: RouteContext<"/api/media-local/[...path]">) {
  if (!usingLocalDb) return new Response(null, { status: 404 });
  const { path } = await ctx.params;
  const rel = path.join("/");
  const data = await readLocalMedia(rel);
  if (!data) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(data), {
    headers: { "Content-Type": contentTypeFor(rel), "Cache-Control": "public, max-age=31536000, immutable" },
  });
}

export async function PUT(req: Request, ctx: RouteContext<"/api/media-local/[...path]">) {
  const { path } = await ctx.params;
  // Staff (cookie de prueba) o un invitado subiendo al álbum (ruta de álbum, validada al registrar la foto).
  if (!usingLocalDb || (!(await cookies()).get("dev_user") && !isAlbumPath(path.join("/")))) return new Response(null, { status: 403 });
  const body = Buffer.from(await req.arrayBuffer());
  if (body.length > 15 * 1024 * 1024) return new Response("Archivo muy grande", { status: 413 });
  await writeLocalMedia(path.join("/"), body);
  return new Response(null, { status: 204 });
}
