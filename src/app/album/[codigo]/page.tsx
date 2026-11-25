import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { asSystem } from "@/lib/db";
import { getPalette, getTemplate } from "@/invitation/templates/registry";
import { paletteStyle } from "@/invitation/templates/types";
import { AlbumUploader } from "./uploader";

export const instant = false;
export const metadata: Metadata = { title: "Álbum de fotos", robots: { index: false, follow: false } };

/** Destino del QR impreso en las mesas: los invitados suben sus fotos al álbum de la boda. */
export default async function AlbumPage({ params }: PageProps<"/album/[codigo]">) {
  await connection();
  const { codigo } = await params;
  if (!/^[a-z0-9]{6,12}$/.test(codigo)) notFound();
  const [row] = await asSystem((tx) =>
    tx.query<{ r: { title: string; template_code: string | null; palette_key: string | null; open: boolean } | null }>(`select public.album_wedding($1) as r`, [codigo]),
  );
  const a = row?.r;
  if (!a) notFound();
  const tpl = getTemplate(a.template_code);
  const palette = getPalette(tpl, a.palette_key);
  return (
    <div className={`inv-root inv-paper min-h-svh ${tpl.fontClassName}`} style={paletteStyle(palette, tpl.fontVars)}>
      <main className="mx-auto flex max-w-md flex-col gap-6 px-6 py-14 text-center">
        <p className="text-xs tracking-[0.35em] text-inv-muted uppercase">Álbum de la boda</p>
        <h1 className="font-inv-script text-5xl leading-tight">{a.title}</h1>
        {a.open ? (
          <>
            <p className="text-inv-muted">Comparte las fotos que tomaste hoy. Los novios las recibirán todas juntas.</p>
            <div className="text-left">
              <AlbumUploader code={codigo} />
            </div>
          </>
        ) : (
          <p className="text-inv-muted">El álbum no está disponible.</p>
        )}
      </main>
    </div>
  );
}
