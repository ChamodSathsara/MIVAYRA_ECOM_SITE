"use client";
import Link from "next/link";
import { useState } from "react";
import { Heart, MessageCircle, Star } from "lucide-react";
import { Img } from "@/components/image";
import { buttonVariants } from "@/components/ui/button";
import { useStore, waLink } from "./provider";
import { cn, money } from "@/lib/utils";
import type { CatalogItem } from "@/server/data";

export function Price({ price, was, from, className }: { price: number; was: number | null; from?: boolean; className?: string }) {
  const { t } = useStore();
  return (
    <span className={cn("inline-flex flex-wrap items-baseline gap-x-2", className)}>
      {from && <span className="text-muted">{t("product.from")}</span>}
      <span className={price === 0 ? "font-semibold uppercase tracking-wide text-burgundy" : was ? "text-danger" : undefined}>{price === 0 ? t("product.free") : money(price)}</span>
      {was && <s className="text-[0.92em] text-muted">{money(was)}</s>}
    </span>
  );
}
export function Stars({ value, className }: { value: number; className?: string }) {
  const { t } = useStore();
  return (
    <span role="img" aria-label={t("review.stars", { n: value.toFixed(value % 1 ? 1 : 0) })} className={cn("inline-flex gap-0.5", className)}>
      {[1, 2, 3, 4, 5].map((i) => <Star key={i} className={cn("size-4 text-gold-deep", i <= Math.round(value) && "fill-current")} />)}
    </span>
  );
}
export function WishButton({ id, name, className }: { id: string; name: string; className?: string }) {
  const { me, toggleWish, t } = useStore();
  const on = me.wishlist.includes(id);
  return (
    <button type="button" aria-pressed={on} aria-label={`${t("product.save")}: ${name}`} onClick={() => toggleWish(id)} className={cn("grid size-11 place-items-center rounded-full bg-ivory/90 text-burgundy hover:bg-ivory", className)}>
      <Heart className={cn("size-5 transition-transform", on && "scale-110 fill-current")} />
    </button>
  );
}
export function WhatsAppButton({ text, label, className }: { text: string; label: string; className?: string }) {
  const { whatsapp } = useStore();
  if (!whatsapp) return null;
  return <a href={waLink(whatsapp, text)} target="_blank" rel="noopener noreferrer" className={cn(buttonVariants({ variant: "whatsapp" }), className)}><MessageCircle />{label}</a>;
}

/** Card with a second picture on hover and colour dots that work as links to that colour. */
export function ProductCard({ p, priority, sizes = "(min-width:1024px) 23vw, (min-width:640px) 31vw, 46vw" }: { p: CatalogItem; priority?: boolean; sizes?: string }) {
  const { t, tx, to } = useStore();
  const [hover, setHover] = useState(false);
  const name = tx(p.nameEn, p.nameSi);
  const isNew = Date.now() - new Date(p.publishedAt).getTime() < 30 * 86_400_000;
  const tag = !p.inStock ? t("product.soldOut") : p.price === 0 ? t("product.free") : p.off ? `−${p.off}%` : p.bestSeller ? t("product.bestSeller") : isNew ? t("product.new") : null;
  const [a, b] = p.images;
  return (
    <article className="group relative" onPointerEnter={() => setHover(true)}>
      <div className="relative aspect-[4/5] overflow-hidden rounded-md bg-blush">
        {a && <Img src={a.url} alt={tx(a.alt, a.altSi) || name} fill sizes={sizes} preload={priority} className="object-cover transition-transform duration-500 group-hover:scale-[1.03]" />}
        {b && hover && <Img src={b.url} alt="" fill sizes={sizes} className="object-cover opacity-0 transition-opacity duration-300 group-hover:opacity-100" />}
        {tag && <span suppressHydrationWarning className={cn("absolute left-3 top-3 rounded-sm px-2.5 py-1 text-xs font-semibold uppercase tracking-wide", (p.off || p.price === 0) && p.inStock ? "bg-gold text-wine" : "bg-ivory text-burgundy")}>{tag}</span>}
      </div>
      <WishButton id={p.id} name={name} className="absolute right-2 top-2 z-10" />
      <div className="pt-3">
        <h3 className="text-[1.05rem] font-medium leading-snug"><Link href={to(`/product/${p.slug}`)} className="after:absolute after:inset-0 group-hover:text-burgundy">{name}</Link></h3>
        <p className="mt-1"><Price price={p.price} was={p.was} from={p.fromPrice} /></p>
        <div className="mt-2 flex items-center justify-between gap-2">
          {p.colors.length > 1 && <ul className="relative z-10 -ml-1.5 flex">{p.colors.slice(0, 5).map((c) => <li key={c.name}><Link href={to(`/product/${p.slug}?colour=${encodeURIComponent(c.name)}`)} prefetch={false} rel="nofollow" aria-label={`${name}, ${tx(c.name, c.nameSi)}`} className="grid size-7 place-items-center"><span className="size-4 rounded-full border border-charcoal/25" style={{ background: c.hex }} /></Link></li>)}</ul>}
          {p.ratingCount > 0 && <span className="flex items-center gap-1 text-sm text-muted"><Star className="size-3.5 fill-gold-deep text-gold-deep" aria-hidden />{p.ratingAvg.toFixed(1)} ({p.ratingCount})</span>}
        </div>
      </div>
    </article>
  );
}
export const ProductGrid = ({ items, priority = 0 }: { items: CatalogItem[]; priority?: number }) => (
  <ul className="grid grid-cols-2 gap-x-4 gap-y-9 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4 lg:gap-x-8 lg:gap-y-12">{items.map((p, i) => <li key={p.id}><ProductCard p={p} priority={i < priority} /></li>)}</ul>
);
