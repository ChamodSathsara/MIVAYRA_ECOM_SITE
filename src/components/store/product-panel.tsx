"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Minus, Play, Plus } from "lucide-react";
import { Img } from "@/components/image";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Price, Stars, WhatsAppButton, WishButton } from "./bits";
import { SizeChart, SizeFinder } from "./size-finder";
import { useStore } from "./provider";
import { cn, money } from "@/lib/utils";
import type { ProductView } from "@/server/data";

export function QtyInput({ value, max, onChange, label }: { value: number; max: number; onChange: (n: number) => void; label: string }) {
  const { t } = useStore();
  const b = "grid size-11 place-items-center hover:bg-blush disabled:opacity-35";
  return (
    <div role="group" aria-label={label} className="inline-flex items-center border border-[#cdb9af] bg-white">
      <button type="button" className={b} aria-label={t("cart.less")} disabled={value <= 1} onClick={() => onChange(value - 1)}><Minus className="size-4" /></button>
      <span className="min-w-8 text-center" aria-live="polite">{value}</span>
      <button type="button" className={b} aria-label={t("cart.more")} disabled={value >= max} onClick={() => onChange(value + 1)}><Plus className="size-4" /></button>
    </div>
  );
}

function Video({ url, title }: { url: string; title: string }) {
  const yt = url.match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/)?.[1];
  return yt ? <iframe className="aspect-video w-full" src={`https://www.youtube-nocookie.com/embed/${yt}`} title={title} allow="encrypted-media; picture-in-picture" allowFullScreen /> : <video className="max-h-[70dvh] w-full" src={url} controls playsInline preload="metadata" />;
}

export function ProductPanel({ p, packaging }: { p: ProductView; packaging: string }) {
  const { t, tx, to, add } = useStore();
  const name = tx(p.nameEn, p.nameSi);
  const colors = useMemo(() => [...new Map(p.variants.map((v) => [v.color, v])).values()], [p.variants]);
  const [color, setColor] = useState(() => (p.variants.find((v) => v.stock > 0) ?? p.variants[0])?.color ?? "");
  const sizes = p.variants.filter((v) => v.color === color);
  const [size, setSize] = useState<string | null>(() => (new Set(p.variants.map((v) => v.size)).size === 1 ? p.variants[0]?.size ?? null : null));
  const [qty, setQty] = useState(1);
  const [need, setNeed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [finder, setFinder] = useState(false);
  const [img, setImg] = useState(0);
  const sizeBox = useRef<HTMLFieldSetElement>(null);

  // A chosen colour brings its own pictures to the front; pictures without a colour are shared.
  const images = useMemo(() => {
    const mine = p.images.filter((i) => i.colorName === color);
    return mine.length ? [...mine, ...p.images.filter((i) => !i.colorName)] : p.images;
  }, [p.images, color]);
  useEffect(() => {
    const c = new URLSearchParams(location.search).get("colour");
    if (c && p.variants.some((v) => v.color === c)) setColor(c);
  }, [p.variants]);
  useEffect(() => { setImg(0); setQty(1); }, [color]);

  const variant = sizes.find((v) => v.size === size) ?? null;
  const shown = variant ?? sizes.reduce((a, b) => (b.price < a.price ? b : a), sizes[0]);
  const soldOut = p.variants.every((v) => v.stock < 1);
  const submit = async () => {
    if (!variant) { setNeed(true); sizeBox.current?.scrollIntoView({ block: "center" }); sizeBox.current?.querySelector("input")?.focus(); return; }
    setBusy(true);
    await add(variant.id, qty, { id: p.id, name: p.nameEn, price: variant.price });
    setBusy(false);
  };
  if (!shown) return <div className="wrap py-20"><h1 className="display text-4xl">{name}</h1><p className="mt-4">{t("cart.unavailable")}</p></div>;
  const current = images[Math.min(img, images.length - 1)];
  const waItem = [name, color && tx(color, shown.colorSi), size, `x${qty}`, money((variant ?? shown).price * qty)].filter(Boolean).join(", ");

  return (
    <div className="wrap mt-6 grid gap-8 md:grid-cols-[1.15fr_1fr] lg:gap-16">
      <div className="md:sticky md:top-24 md:self-start">
        <div className="flex flex-col gap-3 lg:flex-row-reverse">
          {/* Capped to the screen height, so the sticky picture never runs below the fold while the details beside it grow. */}
          <div className="relative aspect-[4/5] flex-1 overflow-hidden bg-blush md:max-h-[calc(100svh-8rem)] md:max-w-[calc((100svh-8rem)*0.8)]">
            {current && <Img key={current.url} src={current.url} alt={tx(current.alt, current.altSi) || name} fill preload fetchPriority="high" sizes="(min-width:1280px) 600px, (min-width:768px) 50vw, 100vw" className="object-cover" />}
            <WishButton id={p.id} name={name} className="absolute right-3 top-3" />
          </div>
          {(images.length > 1 || p.videoUrl) && (
            <ul className="flex gap-2 overflow-x-auto p-1 lg:w-20 lg:flex-col lg:overflow-visible">
              {images.map((i, n) => <li key={i.url}><button aria-label={t("product.image", { n: n + 1 })} aria-current={n === img} onClick={() => setImg(n)} className="relative block aspect-[4/5] w-16 overflow-hidden outline-burgundy aria-[current=true]:outline-2 lg:w-full"><Img src={i.url} alt="" fill sizes="80px" className="object-cover" /></button></li>)}
              {p.videoUrl && <li><Dialog><DialogTrigger aria-label={t("product.video")} className="grid aspect-[4/5] w-16 place-items-center bg-burgundy text-gold lg:w-full"><Play className="size-6" /></DialogTrigger><DialogContent title={name} closeLabel={t("nav.close")}><Video url={p.videoUrl} title={name} /></DialogContent></Dialog></li>}
            </ul>
          )}
        </div>
      </div>

      <div>
        {p.code && <p className="mb-2 text-sm uppercase tracking-[0.14em] text-muted">{t("product.code")}: <span className="font-medium text-charcoal">{p.code}</span></p>}
        <h1 className="display text-4xl lg:text-5xl">{name}</h1>
        {p.ratingCount > 0 && <a href="#reviews" className="mt-3 inline-flex items-center gap-2"><Stars value={p.ratingAvg} /><span className="link">{p.ratingAvg.toFixed(1)} ({p.ratingCount})</span></a>}
        <p className="mt-4 text-2xl"><Price price={shown.price} was={shown.was} from={!variant && new Set(sizes.map((v) => v.price)).size > 1} /></p>
        <p className="mt-4 text-lg text-muted">{tx(p.shortEn, p.shortSi)}</p>

        {(colors.length > 1 || color) && (
          <fieldset className="mt-7"><legend className="mb-2">{t("product.colour")}: <strong className="font-medium">{tx(color, sizes[0]?.colorSi)}</strong></legend>
            <div className="flex flex-wrap gap-1">{colors.map((c) => (
              <label key={c.color} className="relative grid size-11 place-items-center" title={tx(c.color, c.colorSi)}>
                <input type="radio" name="colour" value={c.color} checked={color === c.color} onChange={() => setColor(c.color)} aria-label={tx(c.color, c.colorSi)} className="peer absolute inset-0 opacity-0" />
                <span className="size-8 rounded-full border border-charcoal/25 outline-offset-3 peer-checked:outline-2 peer-checked:outline-burgundy peer-focus-visible:outline-2" style={{ background: c.hex }} />
              </label>))}</div>
          </fieldset>
        )}
        {!(sizes.length === 1 && sizes[0].size === "One size") && (
          <fieldset ref={sizeBox} className="mt-6">
            <legend className="float-left mb-2">{t("product.size")}{size && <>: <strong className="font-medium">{size}</strong></>}</legend>
            {p.sizeGuide && p.sizeGuide.rows.length > 0 && (
              <Dialog open={finder} onOpenChange={setFinder}>
                <DialogTrigger className="link float-right text-burgundy">{t("product.findSize")}</DialogTrigger>
                <DialogContent title={t("size.title")} closeLabel={t("nav.close")}>
                  <SizeFinder rows={p.sizeGuide.rows} onUse={sizes.length > 1 ? (s) => { if (sizes.some((v) => v.size === s)) { setSize(s); setNeed(false); } setFinder(false); } : undefined} />
                  <div className="mt-8"><SizeChart rows={p.sizeGuide.rows} note={tx(p.sizeGuide.noteEn, p.sizeGuide.noteSi)} /></div>
                </DialogContent>
              </Dialog>
            )}
            <div className="clear-both flex flex-wrap gap-2">{sizes.map((v) => (
              <label key={v.id} className="relative">
                <input type="radio" name="size" value={v.size} checked={size === v.size} disabled={v.stock < 1} onChange={() => { setSize(v.size); setNeed(false); setQty(1); }} aria-label={v.stock < 1 ? `${v.size}, ${t("product.soldOut")}` : v.size} className="peer absolute inset-0 opacity-0" />
                <span className={cn("grid min-h-11 min-w-13 place-items-center border border-[#cdb9af] bg-white px-3 peer-checked:border-burgundy peer-checked:bg-burgundy peer-checked:text-gold peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-disabled:bg-transparent peer-disabled:text-muted peer-disabled:line-through", need && "border-danger")}>{v.size}</span>
              </label>))}</div>
            <p aria-live="polite" className="mt-2 min-h-6 text-danger">{need && t("product.chooseSize")}{variant && variant.stock > 0 && variant.stock <= 3 && <span className="text-burgundy">{t("product.lowStock", { n: variant.stock })}</span>}</p>
          </fieldset>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <QtyInput value={qty} max={Math.min(20, variant?.stock ?? 20)} onChange={setQty} label={t("product.qty")} />
          <Button size="lg" className="flex-1" disabled={soldOut || busy} onClick={submit}>{t(soldOut ? "product.soldOut" : "product.add")}</Button>
        </div>
        <div className="mt-3 flex flex-col gap-3">
          {!soldOut && <WhatsAppButton text={t("wa.product", { item: waItem }) + (typeof window === "undefined" ? "" : `\n${location.origin}${location.pathname}`)} label={t("product.whatsapp")} className="w-full" />}
          {p.giftBoxOk && !soldOut && <Link href={to(`/gift-box?with=${p.slug}`)} className={buttonVariants({ variant: "outline", className: "w-full" })}>{t("product.addToGift")}</Link>}
        </div>

        <div className="mt-9 border-t">
          {[[t("product.description"), tx(p.descEn, p.descSi), true], [t("product.care"), tx(p.careEn, p.careSi), false]].map(([h, html, open]) => html ? (
            <details key={h as string} open={open as boolean} className="group border-b"><summary className="flex min-h-14 items-center justify-between font-display text-xl">{h}<Plus className="size-5 transition-transform group-open:rotate-45" /></summary><div className="prose-m pb-6" dangerouslySetInnerHTML={{ __html: html as string }} /></details>
          ) : null)}
          <details className="group border-b"><summary className="flex min-h-14 items-center justify-between font-display text-xl">{t("product.delivery")}<Plus className="size-5 transition-transform group-open:rotate-45" /></summary><div className="pb-6"><p>{packaging}</p><p className="mt-3">{t("product.deliveryText")}</p></div></details>
        </div>
        {variant && <p className="mt-4 text-sm text-muted">{t("product.sku")}: {variant.sku}</p>}
      </div>
    </div>
  );
}
