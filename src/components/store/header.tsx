"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, Heart, Menu, Search, ShoppingBag, User } from "lucide-react";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Img } from "@/components/image";
import { Emblem } from "./emblem";
import { useStore } from "./provider";
import { cn, money } from "@/lib/utils";

export type NavLink = { id: string; label: string; href: string; children: { id: string; label: string; href: string }[] };

function LocaleSwitch({ className }: { className?: string }) {
  const { locale, t } = useStore();
  const path = usePathname().replace(/^\/(en|si)(?=\/|$)/, "") || "/";
  const target = locale === "en" ? (path === "/" ? "/si" : `/si${path}`) : path;
  return <a href={target} hrefLang={locale === "en" ? "si" : "en"} lang={locale === "en" ? "si" : "en"} className={className}>{t("nav.language")}</a>;
}

function SearchPanel({ close }: { close: () => void }) {
  const { t, to, tx } = useStore();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [res, setRes] = useState<{ products: { slug: string; nameEn: string; nameSi: string | null; price: number; image: string | null }[]; categories: { slug: string; nameEn: string; nameSi: string | null }[]; total: number } | null>(null);
  useEffect(() => {
    if (q.trim().length < 2) return setRes(null);
    const c = new AbortController();
    const id = setTimeout(() => fetch(`/api/suggest?q=${encodeURIComponent(q)}`, { signal: c.signal }).then((r) => r.json()).then(setRes).catch(() => {}), 220);
    return () => { clearTimeout(id); c.abort(); };
  }, [q]);
  return (
    <form role="search" onSubmit={(e) => { e.preventDefault(); if (q.trim()) { router.push(to(`/shop?q=${encodeURIComponent(q.trim())}`)); close(); } }}>
      <input autoFocus type="search" name="q" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("nav.searchPlaceholder")} aria-label={t("nav.search")} className="field" autoComplete="off" />
      <div aria-live="polite" className="mt-4">
        {res && !res.total && <p className="text-muted">{t("list.empty")}</p>}
        {res?.categories.map((c) => <Link key={c.slug} href={to(`/category/${c.slug}`)} onClick={close} className="block border-b py-3 font-medium text-burgundy">{tx(c.nameEn, c.nameSi)}</Link>)}
        {res?.products.map((p) => (
          <Link key={p.slug} href={to(`/product/${p.slug}`)} onClick={close} className="flex items-center gap-4 border-b py-3 hover:bg-blush">
            {p.image && <Img src={p.image} alt="" width={56} height={70} className="h-[70px] w-14 object-cover" />}
            <span className="flex-1">{tx(p.nameEn, p.nameSi)}</span><span className="whitespace-nowrap text-muted">{money(p.price)}</span>
          </Link>
        ))}
        {!!res?.total && <button className="link mt-4 min-h-11 text-burgundy">{t("list.results", { n: res.total })}</button>}
      </div>
    </form>
  );
}

/** Desktop menu item with children: opens on hover, click, Enter or Space, and closes on Escape. */
function DropItem({ item }: { item: NavLink }) {
  const { to } = useStore();
  const [open, setOpen] = useState(false);
  const id = useId(), box = useRef<HTMLLIElement>(null), path = usePathname();
  useEffect(() => setOpen(false), [path]);
  return (
    <li ref={box} className="relative" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)} onBlur={(e) => !box.current?.contains(e.relatedTarget) && setOpen(false)} onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
      <button className="flex min-h-11 items-center gap-1 hover:text-burgundy" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>{item.label}<ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} /></button>
      <ul id={id} hidden={!open} className="absolute -left-5 top-full z-40 min-w-60 border bg-ivory py-2 shadow-lg">
        {[...(item.href ? [{ id: "all", label: item.label, href: item.href }] : []), ...item.children].map((c) => <li key={c.id}><Link href={to(c.href)} className="block px-5 py-2.5 hover:bg-blush">{c.label}</Link></li>)}
      </ul>
    </li>
  );
}

export function Header({ nav, name, logo, announcement }: { nav: NavLink[]; name: string; logo: string; announcement: string }) {
  const { t, to, me } = useStore();
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);
  const icon = "relative grid size-11 place-items-center hover:text-burgundy";
  return (
    <>
      {announcement && <p className="bg-wine px-4 py-2 text-center text-[0.95rem] text-gold">{announcement}</p>}
      <header className="sticky top-0 z-30 border-b bg-ivory">
        <div className="wrap grid h-[4.5rem] grid-cols-[1fr_auto_1fr] items-center gap-2 lg:grid-cols-[auto_1fr_auto] lg:gap-10">
          <div className="-ml-3 flex lg:hidden">
            <Dialog open={menu} onOpenChange={setMenu}>
              <DialogTrigger className={icon} aria-label={t("nav.menu")}><Menu className="size-6" /></DialogTrigger>
              <DialogContent side="left" title={t("nav.menu")} closeLabel={t("nav.close")}>
                <nav aria-label={t("nav.menu")}>
                  <ul>
                    {nav.map((n) => (
                      <li key={n.id} className="border-b py-1">
                        {n.children.length ? (
                          <details>
                            <summary className="flex min-h-12 items-center justify-between font-display text-xl">{n.label}<ChevronDown className="size-5" /></summary>
                            <ul className="pb-3 pl-4">{[...(n.href ? [{ id: "all", label: n.label, href: n.href }] : []), ...n.children].map((c) => <li key={c.id}><DialogClose asChild><Link href={to(c.href)} className="block py-2.5">{c.label}</Link></DialogClose></li>)}</ul>
                          </details>
                        ) : <DialogClose asChild><Link href={to(n.href)} className="flex min-h-12 items-center font-display text-xl">{n.label}</Link></DialogClose>}
                      </li>
                    ))}
                    <li className="mt-4"><DialogClose asChild><Link href={to("/account")} className="block py-2.5">{t("nav.account")}</Link></DialogClose></li>
                    <li><DialogClose asChild><Link href={to("/track-order")} className="block py-2.5">{t("track.title")}</Link></DialogClose></li>
                    <li><LocaleSwitch className="block py-2.5 font-medium text-burgundy" /></li>
                  </ul>
                </nav>
              </DialogContent>
            </Dialog>
          </div>
          <Link href={to("/")} className="flex items-center gap-3 text-burgundy" aria-label={`${name}, ${t("nav.home")}`}>
            {logo ? <Img src={logo} alt="" width={120} height={48} className="h-9 w-auto object-contain" /> : <Emblem className="h-7 w-auto lg:h-8" />}
            <span className="font-display text-[1.35rem] tracking-[0.14em] lg:text-2xl">{name}</span>
          </Link>
          <nav aria-label={t("nav.menu")} className="hidden lg:block">
            <ul className="flex flex-wrap items-center justify-center gap-x-7">
              {nav.map((n) => n.children.length ? <DropItem key={n.id} item={n} /> : <li key={n.id}><Link href={to(n.href)} className="flex min-h-11 items-center hover:text-burgundy">{n.label}</Link></li>)}
            </ul>
          </nav>
          <div className="-mr-3 flex justify-end">
            <LocaleSwitch className="hidden items-center px-3 hover:text-burgundy xl:flex" />
            <Dialog open={search} onOpenChange={setSearch}>
              <DialogTrigger className={icon} aria-label={t("nav.search")}><Search className="size-[1.35rem]" /></DialogTrigger>
              <DialogContent side="right" title={t("nav.search")} closeLabel={t("nav.close")}><SearchPanel close={() => setSearch(false)} /></DialogContent>
            </Dialog>
            <Link href={to("/account")} className={cn(icon, "hidden sm:grid")} aria-label={t("nav.account")}><User className="size-[1.35rem]" /></Link>
            <Link href={to("/wishlist")} className={cn(icon, "hidden sm:grid")} aria-label={t("nav.wishlist")}><Heart className={cn("size-[1.35rem]", me.wishlist.length && "fill-burgundy text-burgundy")} /></Link>
            <Link href={to("/cart")} className={icon} aria-label={`${t("nav.cart")}${me.cart ? `, ${me.cart}` : ""}`}>
              <ShoppingBag className="size-[1.35rem]" />
              {me.cart > 0 && <span className="absolute right-0.5 top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-burgundy px-1 text-xs font-medium text-gold">{me.cart}</span>}
            </Link>
          </div>
        </div>
      </header>
    </>
  );
}
