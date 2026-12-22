"use client";
import { useRef, useState } from "react";
import { Star } from "lucide-react";
import { Img } from "@/components/image";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Check, Field, Input, Textarea } from "@/components/ui/form";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { buttonVariants } from "@/components/ui/button";
import { submitReview, type Fail } from "@/server/actions/store";
import { Stars } from "./bits";
import { useStore } from "./provider";
import { cn, formatDate } from "@/lib/utils";
import type { ReviewView } from "@/server/data";

/** Shrinks phone photos in the browser so that uploads are quick and stay under the size limit. Also drops location data. */
export async function shrink(file: File, max = 1600): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = bmp.width * k; c.height = bmp.height * k;
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.85));
    return blob ? new File([blob], "photo.jpg", { type: "image/jpeg" }) : file;
  } catch { return file; }
}

export function Reviews({ productId, avg, count, reviews }: { productId: string; avg: number; count: number; reviews: ReviewView[] }) {
  const { t, locale, explain, me } = useStore();
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState<Fail | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [stars, setStars] = useState(0);
  const form = useRef<HTMLFormElement>(null);
  const e = (k: string) => (err?.fields?.[k] ? t(err.fields[k]) : undefined);
  return (
    <section id="reviews" className="wrap mt-20 scroll-mt-24">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b pb-6">
        <div><h2 className="display text-3xl sm:text-4xl">{t("review.title")}</h2>{count > 0 && <p className="mt-2 flex items-center gap-2"><Stars value={avg} />{avg.toFixed(1)} ({count})</p>}</div>
        <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setDone(null); }}>
          <DialogTrigger className={buttonVariants({ variant: "outline" })}>{t("review.write")}</DialogTrigger>
          <DialogContent title={t("review.write")} closeLabel={t("nav.close")}>
            {done ? <p role="status" className="py-8 text-center text-lg">{done}</p> : (
              <form ref={form} className="grid gap-5" onSubmit={async (ev) => {
                ev.preventDefault(); setBusy(true); setErr(null);
                const fd = new FormData(ev.currentTarget);
                const photos = (fd.getAll("photos") as File[]).filter((f) => f.size).slice(0, 3);
                fd.delete("photos");
                for (const f of photos) fd.append("photos", await shrink(f));
                const r = await submitReview(fd).catch((): Fail => ({ ok: false, error: "error.generic" }));
                setBusy(false);
                if (r.ok) setDone(t(r.live ? "review.live" : "review.sent")); else setErr(r);
              }}>
                <input type="hidden" name="productId" value={productId} />
                <fieldset><legend className="mb-1 font-medium">{t("review.rating")}</legend>
                  <div className="-ml-2 flex">{[1, 2, 3, 4, 5].map((n) => <label key={n} className="relative grid size-11 place-items-center"><input type="radio" name="rating" value={n} onChange={() => setStars(n)} aria-label={t("review.stars", { n })} className="peer absolute inset-0 opacity-0" /><Star className={cn("size-7 text-gold-deep peer-focus-visible:outline-2", n <= stars && "fill-current")} /></label>)}</div>
                  {e("rating") && <p className="text-sm text-danger">{e("rating")}</p>}
                </fieldset>
                <Field label={t("review.name")} error={e("name")}><Input name="name" defaultValue={me.name ?? ""} autoComplete="name" /></Field>
                <Check name="anonymous" label={t("review.anonymous")} className="-mt-3" />
                <Field label={t("review.headline")}><Input name="title" maxLength={100} /></Field>
                <Field label={t("review.body")} error={e("body")}><Textarea name="body" rows={4} maxLength={2000} /></Field>
                <Field label={t("review.photos")} hint={t("review.photosHint")}><Input name="photos" type="file" accept="image/jpeg,image/png,image/webp" multiple /></Field>
                {err && <p role="alert" className="text-danger">{explain(err)}</p>}
                <Button type="submit" disabled={busy}>{t("review.send")}</Button>
              </form>
            )}
          </DialogContent>
        </Dialog>
      </div>
      {!reviews.length && <p className="py-10 text-muted">{t("review.none")}</p>}
      <ul>
        {reviews.map((r) => (
          <li key={r.id} className="grid gap-3 border-b py-7 md:grid-cols-[14rem_1fr]">
            <div><p className="font-medium">{r.name ?? t("review.anonName")}</p><time dateTime={r.createdAt} className="block text-muted">{formatDate(r.createdAt, locale)}</time>{r.verified && <Badge tone="ok" className="mt-2">{t("review.verified")}</Badge>}</div>
            <div>
              <Stars value={r.rating} />{r.title && <h3 className="mt-1 font-display text-xl">{r.title}</h3>}<p className="mt-2 max-w-2xl whitespace-pre-line">{r.body}</p>
              {r.images.length > 0 && <ul className="mt-4 flex gap-2">{r.images.map((u, i) => <li key={u}><Dialog><DialogTrigger className="relative block size-20 overflow-hidden"><Img src={u} alt={t("product.image", { n: i + 1 })} fill sizes="80px" className="object-cover" /></DialogTrigger><DialogContent title={r.title ?? t("review.title")} closeLabel={t("nav.close")}><div className="relative h-[70dvh]"><Img src={u} alt="" fill sizes="600px" className="object-contain" /></div></DialogContent></Dialog></li>)}</ul>}
              {r.reply && <div className="mt-4 border-l-2 border-gold pl-4"><p className="font-medium">{t("review.reply")}</p><p className="whitespace-pre-line text-muted">{r.reply}</p></div>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
