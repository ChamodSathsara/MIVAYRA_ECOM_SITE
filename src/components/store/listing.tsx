"use client";
import Form from "next/form";
import Link from "next/link";
import { useRef, useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Check, Input, Select } from "@/components/ui/form";
import { useStore } from "./provider";
import { ProductCard } from "./bits";
import type { CatalogItem } from "@/server/data";

export type Facets = { sizes: string[]; colors: { name: string; nameSi: string | null; hex: string }[] };
type Q = Record<string, string | undefined>;

function Filters({ q, facets, auto, onDone }: { q: Q; facets: Facets; auto?: boolean; onDone?: () => void }) {
  const { t, tx } = useStore();
  const form = useRef<HTMLFormElement>(null);
  const has = (k: string, v: string) => (q[k] ?? "").split(",").includes(v);
  const send = () => auto && form.current?.requestSubmit();
  return (
    <Form ref={form} action="" scroll={false} onSubmit={onDone} className="grid gap-7" onChange={(e) => (e.target as unknown as HTMLInputElement).type !== "number" && send()}>
      {q.q && <input type="hidden" name="q" value={q.q} />}
      {q.sort && <input type="hidden" name="sort" value={q.sort} />}
      {facets.sizes.length > 1 && (
        <fieldset><legend className="mb-2 font-medium">{t("product.size")}</legend>
          <div className="flex flex-wrap gap-2">{facets.sizes.map((s) => (
            <label key={s} className="relative"><input type="checkbox" name="size" value={s} defaultChecked={has("size", s)} className="peer absolute inset-0 opacity-0" />
              <span className="grid min-h-10 min-w-11 place-items-center border border-[#cdb9af] bg-white px-2 peer-checked:border-burgundy peer-checked:bg-burgundy peer-checked:text-gold peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2">{s}</span></label>))}</div>
        </fieldset>
      )}
      {facets.colors.length > 1 && (
        <fieldset><legend className="mb-1 font-medium">{t("product.colour")}</legend>
          {facets.colors.map((c) => <Check key={c.name} name="color" value={c.name} defaultChecked={has("color", c.name)} className="min-h-0 py-1.5" label={<span className="flex items-center gap-2"><span className="size-4 rounded-full border border-charcoal/25" style={{ background: c.hex }} />{tx(c.name, c.nameSi)}</span>} />)}
        </fieldset>
      )}
      <fieldset><legend className="mb-2 font-medium">{t("list.price")} (Rs.)</legend>
        <div className="flex gap-2"><Input type="number" inputMode="numeric" min={0} name="min" defaultValue={q.min} placeholder={t("list.min")} aria-label={t("list.min")} onBlur={(e) => e.target.value !== (q.min ?? "") && send()} /><Input type="number" inputMode="numeric" min={0} name="max" defaultValue={q.max} placeholder={t("list.max")} aria-label={t("list.max")} onBlur={(e) => e.target.value !== (q.max ?? "") && send()} /></div>
      </fieldset>
      <div><Check name="sale" value="1" defaultChecked={!!q.sale} label={t("list.onSale")} className="py-1.5" /><Check name="stock" value="1" defaultChecked={!!q.stock} label={t("list.inStock")} className="py-1.5" /></div>
      <Button type="submit" className={auto ? "sr-only focus:not-sr-only" : "w-full"}>{t("list.apply")}</Button>
    </Form>
  );
}

export function Listing({ items, total, page, pages, q, facets, base }: { items: CatalogItem[]; total: number; page: number; pages: number; q: Q; facets: Facets; base: string }) {
  const { t, to } = useStore();
  const [open, setOpen] = useState(false);
  const url = (over: Q) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...q, page: undefined, ...over })) if (v) p.set(k, v);
    const s = p.toString();
    return to(base) + (s ? `?${s}` : "");
  };
  const active = ["size", "color", "min", "max", "sale", "stock"].filter((k) => q[k]).length;
  const key = JSON.stringify(q);
  return (
    <div className="wrap mt-8">
      <div>
        <div className="mb-7 flex flex-wrap items-center justify-between gap-3 border-b pb-4">
          <div className="flex flex-wrap items-center gap-3">
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger className={buttonVariants({ variant: "outline", className: "min-h-11 gap-2 bg-white px-5" })}><SlidersHorizontal className="size-4" />{t("list.filters")}{active > 0 && <span className="grid size-5 place-items-center rounded-full bg-burgundy text-xs text-gold">{active}</span>}</DialogTrigger>
              <DialogContent side="left" title={t("list.filters")} closeLabel={t("nav.close")}><Filters key={key} q={q} facets={facets} onDone={() => setOpen(false)} />{active > 0 && <Link href={to(base)} onClick={() => setOpen(false)} className="link mt-5 inline-block">{t("list.clear")}</Link>}</DialogContent>
            </Dialog>
            {active > 0 && <Link href={url({ size: undefined, color: undefined, min: undefined, max: undefined, sale: undefined, stock: undefined })} scroll={false} className="link text-burgundy">{t("list.clear")}</Link>}
            <p aria-live="polite" className="text-muted">{total === 1 ? t("list.result1") : t("list.results", { n: total })}</p>
          </div>
          <div className="flex items-center gap-2">
            <Form action="" scroll={false} key={`s${key}`} onChange={(e) => e.currentTarget.requestSubmit()}>
              {Object.entries(q).map(([k, v]) => v && k !== "sort" && k !== "page" ? <input key={k} type="hidden" name={k} value={v} /> : null)}
              <Select name="sort" defaultValue={q.sort ?? ""} aria-label={t("list.sort")} className="min-h-11 py-1.5">
                <option value="">{q.q ? t("list.relevance") : t("list.featured")}</option><option value="new">{t("list.new")}</option><option value="popular">{t("list.popular")}</option><option value="rating">{t("list.rating")}</option><option value="price-asc">{t("list.priceAsc")}</option><option value="price-desc">{t("list.priceDesc")}</option>
              </Select>
              <noscript><button>{t("list.apply")}</button></noscript>
            </Form>
          </div>
        </div>
        <h2 className="sr-only">{t("list.apply")}</h2>
        {items.length ? <ul className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-6 lg:gap-y-12"><ProductGridItems items={items} /></ul> : (
          <div className="py-16 text-center"><p className="display text-3xl">{t("list.empty")}</p><p className="mt-3 text-muted">{t("list.emptyHint")}</p><Link href={to("/shop")} className={buttonVariants({ className: "mt-6" })}>{t("nav.shop")}</Link></div>
        )}
        {pages > 1 && (
          <nav aria-label={t("list.page", { n: page, m: pages })} className="mt-14 flex items-center justify-center gap-5">
            {page > 1 && <Link rel="prev" href={url({ page: page > 2 ? String(page - 1) : undefined })} className={buttonVariants({ variant: "outline" })}>{t("list.prev")}</Link>}
            <span>{t("list.page", { n: page, m: pages })}</span>
            {page < pages && <Link rel="next" href={url({ page: String(page + 1) })} className={buttonVariants({ variant: "outline" })}>{t("list.next")}</Link>}
          </nav>
        )}
      </div>
    </div>
  );
}
const ProductGridItems = ({ items }: { items: CatalogItem[] }) => items.map((p, i) => <li key={p.id}><ProductCard p={p} priority={i < 3} sizes="(min-width:1344px) 320px, (min-width:1024px) 24vw, (min-width:768px) 31vw, 47vw" /></li>);
