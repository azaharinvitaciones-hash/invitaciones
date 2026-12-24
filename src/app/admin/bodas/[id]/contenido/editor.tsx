"use client";

import { useCallback, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useFieldArray, useForm, useWatch, type Control, type UseFormRegister } from "react-hook-form";
import { toast } from "sonner";
import { PreviewFrame } from "@/components/shared/preview-frame";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { getMessages } from "@/i18n";
import { compressImage } from "@/lib/media/compress";
import type { Catalog } from "@/lib/admin/catalog";
import type { VenueInput } from "@/lib/weddings/schemas";
import type { LocalizedContent } from "@/invitation/types";
import { addGalleryPhotoAction, deletePhotoAction, prepareUploadAction, saveContentAction } from "@/app/admin/actions";

const t = getMessages().admin.editor;
const tw = getMessages().admin.wizard;

export type EditorValues = {
  templateCode: string;
  paletteKey: string;
  date: string;
  time: string;
  rsvpDeadline: string;
  coupleContactPhone: string;
  hero: { kicker: string; subtitle: string; photo: string };
  story: { title: string; body: string; photo: string };
  dress: { title: string; body: string };
  itinerary: { time: string; title: string; description: string }[];
  gifts: {
    title: string;
    body: string;
    links: { label: string; url: string }[];
    bank: { bank: string; account_type: string; number: string; holder: string; id_number: string };
  };
  faq: { q: string; a: string }[];
  menuText: string;
  music: { path: string; title: string };
  venues: VenueInput[];
};

type Features = { itinerary: boolean; gallery: boolean; menu: boolean };
type Photo = { id: string; storage_path: string; url: string };

const clean = (s: string) => s.trim() || undefined;

/** Valores del formulario → contenido guardado (sin campos vacíos). */
function toContent(v: EditorValues): LocalizedContent {
  const links = v.gifts.links.filter((l) => l.label.trim() && l.url.trim());
  const bank = Object.fromEntries(Object.entries(v.gifts.bank).filter(([, x]) => x.trim()));
  return {
    hero: { kicker: clean(v.hero.kicker), subtitle: clean(v.hero.subtitle), photo: clean(v.hero.photo) ?? null },
    story: v.story.body.trim() ? { title: clean(v.story.title), body: v.story.body.trim(), photo: clean(v.story.photo) ?? null } : undefined,
    dress_code: v.dress.body.trim() ? { title: clean(v.dress.title), body: v.dress.body.trim() } : undefined,
    itinerary: v.itinerary.filter((i) => i.time.trim() && i.title.trim()).map((i) => ({ time: i.time, title: i.title, description: clean(i.description) })),
    gifts:
      v.gifts.body.trim() || links.length || Object.keys(bank).length
        ? { title: clean(v.gifts.title), body: clean(v.gifts.body), links, bank: Object.keys(bank).length ? bank : undefined }
        : undefined,
    faq: v.faq.filter((f) => f.q.trim() && f.a.trim()),
    menu_options: v.menuText.split("\n").map((x) => x.trim()).filter(Boolean),
    music: v.music.path ? { path: v.music.path, title: clean(v.music.title) ?? null } : undefined,
  };
}

async function uploadFile(weddingId: string, kind: "hero" | "story" | "gallery" | "music", file: File): Promise<string> {
  const blob = kind === "music" ? file : await compressImage(file);
  const type = blob.type || file.type;
  const prep = await prepareUploadAction(weddingId, kind, type);
  if (!prep.ok) throw new Error(prep.error);
  const target = prep.data;
  if (target.type === "local") {
    const res = await fetch(target.url, { method: "PUT", body: blob, headers: { "Content-Type": type } });
    if (!res.ok) throw new Error(getMessages().admin.errors.MEDIA_UPLOAD);
  } else {
    const { getBrowserClient } = await import("@/lib/supabase/browser");
    const { error } = await getBrowserClient().storage.from("wedding-media").uploadToSignedUrl(target.path, target.token, blob, { contentType: type });
    if (error) throw new Error(getMessages().admin.errors.MEDIA_UPLOAD);
  }
  return target.path;
}

function Section({ title, children, disabled }: { title: string; children: ReactNode; disabled?: boolean }) {
  return (
    <details open className="group rounded-xl border bg-card">
      <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4 font-medium">
        {title}
        <span aria-hidden className="text-muted-foreground transition-transform group-open:rotate-180">
          ⌄
        </span>
      </summary>
      <div className="space-y-4 px-5 pb-5">
        {disabled && <p className="rounded-md bg-muted p-2 text-xs text-muted-foreground">{t.featureOff}</p>}
        {children}
      </div>
    </details>
  );
}

function F({ label, children, htmlFor, hint }: { label: string; children: ReactNode; htmlFor?: string; hint?: string }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function MediaField({
  weddingId,
  kind,
  value,
  onChange,
  accept,
  mediaBase,
}: {
  weddingId: string;
  kind: "hero" | "story" | "music";
  value: string;
  onChange: (path: string) => void;
  accept: string;
  mediaBase: (path: string) => string | null;
}) {
  const [busy, setBusy] = useState(false);
  const url = mediaBase(value);
  return (
    <div className="flex items-center gap-3">
      {kind !== "music" && url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" className="size-16 rounded-lg object-cover" />
      ) : kind === "music" && url ? (
        <audio src={url} controls preload="none" className="h-9 max-w-56" />
      ) : null}
      <label className={cn("inline-flex h-9 cursor-pointer items-center rounded-md border px-3 text-sm hover:bg-accent", busy && "opacity-50")}>
        {busy ? t.uploading : t.upload}
        <input
          type="file"
          accept={accept}
          className="sr-only"
          disabled={busy}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            setBusy(true);
            try {
              onChange(await uploadFile(weddingId, kind, file));
            } catch (err) {
              toast.error((err as Error).message);
            } finally {
              setBusy(false);
              e.target.value = "";
            }
          }}
        />
      </label>
      {value && (
        <Button type="button" variant="ghost" size="sm" onClick={() => onChange("")}>
          {t.remove}
        </Button>
      )}
    </div>
  );
}

function ListField<T extends Record<string, string>>({
  control,
  register,
  name,
  empty,
  fields: cols,
}: {
  control: Control<EditorValues>;
  register: UseFormRegister<EditorValues>;
  name: "itinerary" | "faq" | "gifts.links";
  empty: T;
  fields: { key: keyof T & string; label: string; multiline?: boolean; className?: string }[];
}) {
  const arr = useFieldArray({ control, name: name as "faq" });
  return (
    <div className="space-y-2">
      {arr.fields.map((f, i) => (
        <div key={f.id} className="flex items-start gap-2">
          <div className="grid flex-1 gap-2 sm:grid-cols-6">
            {cols.map((c) =>
              c.multiline ? (
                <Textarea key={c.key} rows={2} placeholder={c.label} aria-label={c.label} className={c.className} {...register(`${name}.${i}.${c.key}` as never)} />
              ) : (
                <Input key={c.key} placeholder={c.label} aria-label={c.label} className={c.className} {...register(`${name}.${i}.${c.key}` as never)} />
              ),
            )}
          </div>
          <Button type="button" variant="ghost" size="sm" onClick={() => arr.remove(i)} aria-label={t.remove}>
            ✕
          </Button>
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" onClick={() => arr.append(empty as never)}>
        + {t.addItem}
      </Button>
    </div>
  );
}

export function ContentEditor({
  weddingId,
  language,
  languages,
  initial,
  catalog,
  features,
  photos: initialPhotos,
  mediaPrefix,
}: {
  weddingId: string;
  language: "es" | "en";
  languages: string[];
  initial: EditorValues;
  catalog: Catalog;
  features: Features;
  photos: Photo[];
  mediaPrefix: string;
}) {
  const router = useRouter();
  const { register, control, setValue, getValues, formState } = useForm<EditorValues>({ defaultValues: initial });
  const venues = useFieldArray({ control, name: "venues" });
  const values = useWatch({ control });
  const [status, setStatus] = useState<"saved" | "dirty" | "saving">("saved");
  const [previewKey, setPreviewKey] = useState(0);
  const [photos, setPhotos] = useState(initialPhotos);
  const [, start] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const first = useRef(true);

  const mediaBase = useCallback(
    (path: string) => (!path ? null : path.startsWith("/") || /^https?:/.test(path) ? path : `${mediaPrefix}${path}`),
    [mediaPrefix],
  );

  const save = useCallback(() => {
    const v = getValues();
    setStatus("saving");
    start(async () => {
      const r = await saveContentAction(weddingId, {
        language,
        content: toContent(v),
        venues: v.venues,
        templateCode: v.templateCode,
        paletteKey: v.paletteKey,
        dateTime: { date: v.date, time: v.time },
        rsvpDeadline: v.rsvpDeadline,
        coupleContactPhone: v.coupleContactPhone,
      });
      if (r.ok) {
        setStatus("saved");
        setPreviewKey((k) => k + 1);
      } else {
        setStatus("dirty");
        toast.error(r.error);
      }
    });
  }, [getValues, language, weddingId]);

  // Autoguardado 1,2 s después del último cambio → recarga la vista previa
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setStatus("dirty");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(save, 1200);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [values, save]);

  const template = catalog.templates.find((x) => x.code === values.templateCode);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_420px]">
      <form className="space-y-4" onSubmit={(e) => (e.preventDefault(), save())}>
        <div className="sticky top-16 z-10 flex items-center justify-between gap-3 rounded-xl border bg-background/95 px-4 py-2 backdrop-blur">
          <span className="text-sm text-muted-foreground" role="status" aria-live="polite">
            {status === "saving" ? t.saving : status === "dirty" ? t.unsaved : t.saved}
          </span>
          <div className="flex items-center gap-2">
            {languages.length > 1 && (
              <select
                aria-label={t.language}
                value={language}
                onChange={(e) => router.push(`?lang=${e.target.value}`)}
                className="h-8 rounded-md border bg-background px-2 text-sm"
              >
                {languages.map((l) => (
                  <option key={l} value={l}>
                    {l === "es" ? "Español" : "English"}
                  </option>
                ))}
              </select>
            )}
            <Button type="submit" size="sm" disabled={status === "saving" || formState.isSubmitting}>
              {t.save}
            </Button>
          </div>
        </div>

        <Section title={t.sections.design}>
          <div className="grid gap-3 sm:grid-cols-2">
            {catalog.templates.map((tp) => (
              <label key={tp.code} className={cn("cursor-pointer rounded-xl border p-3", values.templateCode === tp.code && "border-primary bg-accent")}>
                <input type="radio" value={tp.code} className="sr-only" {...register("templateCode", { onChange: () => setValue("paletteKey", tp.palettes[0]?.key ?? "") })} />
                {tp.name}
              </label>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {template?.palettes.map((p) => (
              <label key={p.key} className={cn("flex cursor-pointer items-center gap-2 rounded-xl border p-2 text-sm", values.paletteKey === p.key && "border-primary bg-accent")}>
                <input type="radio" value={p.key} className="sr-only" {...register("paletteKey")} />
                <span className="flex">
                  {[p.bg, p.accent, p.ink].map((c) => (
                    <span key={c} className="-ml-1 size-5 rounded-full border first:ml-0" style={{ background: c }} />
                  ))}
                </span>
                {p.name}
              </label>
            ))}
          </div>
        </Section>

        <Section title={t.sections.cover}>
          <div className="grid gap-4 sm:grid-cols-2">
            <F label={t.kicker} htmlFor="kicker">
              <Input id="kicker" {...register("hero.kicker")} />
            </F>
            <F label={t.subtitle} htmlFor="subtitle">
              <Input id="subtitle" {...register("hero.subtitle")} />
            </F>
          </div>
          <F label={t.photo}>
            <MediaField weddingId={weddingId} kind="hero" accept="image/*" value={values.hero?.photo ?? ""} onChange={(p) => setValue("hero.photo", p)} mediaBase={mediaBase} />
          </F>
        </Section>

        <Section title={t.sections.date}>
          <div className="grid gap-4 sm:grid-cols-3">
            <F label={tw.date} htmlFor="date">
              <Input id="date" type="date" {...register("date")} />
            </F>
            <F label={tw.time} htmlFor="time">
              <Input id="time" type="time" {...register("time")} />
            </F>
            <F label={tw.deadline} htmlFor="deadline">
              <Input id="deadline" type="date" {...register("rsvpDeadline")} />
            </F>
          </div>
          <F label={tw.contactPhone} htmlFor="cphone">
            <Input id="cphone" type="tel" {...register("coupleContactPhone")} />
          </F>
        </Section>

        <Section title={t.sections.story}>
          <F label={t.storyTitle} htmlFor="st">
            <Input id="st" {...register("story.title")} />
          </F>
          <F label={t.storyBody} htmlFor="sb">
            <Textarea id="sb" rows={5} {...register("story.body")} />
          </F>
          <F label={t.photo}>
            <MediaField weddingId={weddingId} kind="story" accept="image/*" value={values.story?.photo ?? ""} onChange={(p) => setValue("story.photo", p)} mediaBase={mediaBase} />
          </F>
        </Section>

        <Section title={t.sections.venues}>
          <p className="text-xs text-muted-foreground">{tw.coordsHint}</p>
          {venues.fields.map((v, i) => (
            <div key={v.id} className="grid gap-2 rounded-xl border p-3 sm:grid-cols-6">
              <select className="h-9 w-full min-w-0 rounded-lg border border-input bg-background px-2.5 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 w-auto" aria-label={`${tw.venues} ${i + 1}`} {...register(`venues.${i}.kind`)}>
                {(["ceremonia", "recepcion", "otro"] as const).map((k) => (
                  <option key={k} value={k}>
                    {tw.venueKinds[k]}
                  </option>
                ))}
              </select>
              <Input className="sm:col-span-3" placeholder={tw.venueName} aria-label={`${tw.venueName} ${i + 1}`} {...register(`venues.${i}.name`)} />
              <Input type="time" aria-label={`${tw.venueTime} ${i + 1}`} {...register(`venues.${i}.time`)} />
              <Button type="button" variant="ghost" size="sm" onClick={() => venues.remove(i)}>
                {t.remove}
              </Button>
              <Input className="sm:col-span-3" placeholder={tw.venueAddress} aria-label={`${tw.venueAddress} ${i + 1}`} {...register(`venues.${i}.address`)} />
              <Input className="sm:col-span-3" placeholder={tw.venueMaps} aria-label={`${tw.venueMaps} ${i + 1}`} {...register(`venues.${i}.mapsUrl`)} />
              <Input type="number" step="any" placeholder={tw.venueLat} aria-label={`${tw.venueLat} ${i + 1}`} className="sm:col-span-3" {...register(`venues.${i}.lat`, { setValueAs: (x) => (x === "" || x == null ? null : Number(x)) })} />
              <Input type="number" step="any" placeholder={tw.venueLng} aria-label={`${tw.venueLng} ${i + 1}`} className="sm:col-span-3" {...register(`venues.${i}.lng`, { setValueAs: (x) => (x === "" || x == null ? null : Number(x)) })} />
            </div>
          ))}
          {venues.fields.length < 4 && (
            <Button type="button" variant="outline" size="sm" onClick={() => venues.append({ kind: "otro", name: "", address: "", mapsUrl: "", time: "", notes: "" })}>
              + {tw.addVenue}
            </Button>
          )}
        </Section>

        <Section title={t.sections.dress}>
          <F label={t.dressBody} htmlFor="dress">
            <Input id="dress" {...register("dress.body")} />
          </F>
        </Section>

        <Section title={t.sections.itinerary} disabled={!features.itinerary}>
          <ListField
            control={control}
            register={register}
            name="itinerary"
            empty={{ time: "", title: "", description: "" }}
            fields={[
              { key: "time", label: t.itineraryTime },
              { key: "title", label: t.itineraryTitle, className: "sm:col-span-2" },
              { key: "description", label: t.itineraryDesc, className: "sm:col-span-3" },
            ]}
          />
        </Section>

        <Section title={t.sections.gifts}>
          <F label={t.giftsBody} htmlFor="gb">
            <Textarea id="gb" rows={2} {...register("gifts.body")} />
          </F>
          <F label={t.giftLinks}>
            <ListField
              control={control}
              register={register}
              name="gifts.links"
              empty={{ label: "", url: "" }}
              fields={[
                { key: "label", label: t.linkLabel, className: "sm:col-span-2" },
                { key: "url", label: t.linkUrl, className: "sm:col-span-4" },
              ]}
            />
          </F>
          <fieldset className="grid gap-2 sm:grid-cols-2">
            <legend className="mb-2 text-sm font-medium">{t.bank}</legend>
            <Input placeholder={t.bankName} aria-label={t.bankName} {...register("gifts.bank.bank")} />
            <Input placeholder={t.accountType} aria-label={t.accountType} {...register("gifts.bank.account_type")} />
            <Input placeholder={t.accountNumber} aria-label={t.accountNumber} {...register("gifts.bank.number")} />
            <Input placeholder={t.holder} aria-label={t.holder} {...register("gifts.bank.holder")} />
            <Input placeholder={t.idNumber} aria-label={t.idNumber} {...register("gifts.bank.id_number")} />
          </fieldset>
        </Section>

        <Section title={t.sections.faq}>
          <ListField
            control={control}
            register={register}
            name="faq"
            empty={{ q: "", a: "" }}
            fields={[
              { key: "q", label: t.question, className: "sm:col-span-2" },
              { key: "a", label: t.answer, multiline: true, className: "sm:col-span-4" },
            ]}
          />
        </Section>

        <Section title={t.sections.menu} disabled={!features.menu}>
          <F label={t.sections.menu} htmlFor="menu" hint={t.menuHint}>
            <Textarea id="menu" rows={4} {...register("menuText")} />
          </F>
        </Section>

        <Section title={t.sections.music}>
          <MediaField weddingId={weddingId} kind="music" accept="audio/mpeg,audio/mp4,audio/aac,audio/ogg" value={values.music?.path ?? ""} onChange={(p) => setValue("music.path", p)} mediaBase={mediaBase} />
          <p className="text-xs text-muted-foreground">{t.musicHint}</p>
        </Section>

        <Section title={t.sections.gallery} disabled={!features.gallery}>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {photos.map((p) => (
              <div key={p.id} className="group relative aspect-square overflow-hidden rounded-lg">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.url} alt="" className="size-full object-cover" />
                <button
                  type="button"
                  aria-label={t.remove}
                  className="absolute top-1 right-1 rounded-full bg-black/60 px-2 text-white"
                  onClick={async () => {
                    const r = await deletePhotoAction(weddingId, p.id);
                    if (r.ok) {
                      setPhotos((ps) => ps.filter((x) => x.id !== p.id));
                      setPreviewKey((k) => k + 1);
                    } else toast.error(r.error);
                  }}
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
          <label className="inline-flex h-9 cursor-pointer items-center rounded-md border px-3 text-sm hover:bg-accent">
            {t.upload}
            <input
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              onChange={async (e) => {
                for (const file of Array.from(e.target.files ?? [])) {
                  try {
                    const path = await uploadFile(weddingId, "gallery", file);
                    const r = await addGalleryPhotoAction(weddingId, path);
                    if (r.ok) setPhotos((ps) => [...ps, { id: r.data.id, storage_path: path, url: mediaBase(path)! }]);
                    else toast.error(r.error);
                  } catch (err) {
                    toast.error((err as Error).message);
                  }
                }
                e.target.value = "";
                setPreviewKey((k) => k + 1);
              }}
            />
          </label>
          <p className="text-xs text-muted-foreground">{t.galleryHint}</p>
        </Section>
      </form>

      <aside className="lg:sticky lg:top-20 lg:self-start">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-sm font-medium">{t.previewTitle}</p>
          <Button type="button" variant="ghost" size="sm" onClick={() => setPreviewKey((k) => k + 1)}>
            {t.reload}
          </Button>
        </div>
        <div className="mx-auto w-[390px] max-w-full overflow-hidden rounded-[2.5rem] border-8 border-neutral-900 shadow-xl">
          <PreviewFrame
            key={previewKey}
            title={t.previewTitle}
            src={`/vista-previa/${weddingId}?abrir=1${language === "en" ? "&lang=en" : ""}`}
            className="h-[740px] w-full bg-white"
          />
        </div>
      </aside>
    </div>
  );
}
