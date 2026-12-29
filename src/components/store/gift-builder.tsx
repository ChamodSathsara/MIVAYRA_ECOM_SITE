"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check as Tick, X } from "lucide-react";
import { Img } from "@/components/image";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { addGift, giftVariants } from "@/server/actions/store";
import { useStore } from "./provider";
import { GiftPreview } from "./gift-preview";
import { cn, money } from "@/lib/utils";
import type { CatalogItem } from "@/server/data";

export type GiftOpt = { id: string; kind: "BOX" | "WRAP" | "CARD"; name: string; desc: string; price: number; image: string | null; colorHex: string | null; maxItems: number };
type Piece = { key: string; variantId: string; name: string; label: string; price: number; image: string | null };
type V = Awaited<ReturnType<typeof giftVariants>>[number];

function Choice({ o, on, pick, sub }: { o: GiftOpt; on: boolean; pick: () => void; sub?: string }) {
  const { t } = useStore();
  return (
    <button type="button" aria-pressed={on} onClick={pick} className={cn("relative flex flex-col border bg-white text-left transition-colors", on ? "border-burgundy outline-1 outline-burgundy" : "hover:border-burgundy")}>
      {o.image ? <span className="relative block aspect-[4/3] w-full bg-blush"><Img src={o.image} alt="" fill sizes="(min-width:1024px) 220px, 45vw" className="object-cover" /></span> : o.colorHex ? <span className="block h-16 w-full" style={{ background: o.colorHex }} /> : null}
      {on && <span className="absolute right-2 top-2 grid size-7 place-items-center rounded-full bg-burgundy text-gold"><Tick className="size-4" /></span>}
      <span className="p-3"><span className="block font-medium">{o.name}</span>{(sub || o.desc) && <span className="block text-[0.95rem] text-muted">{sub ?? o.desc}</span>}<span className="mt-1 block">{o.price ? money(o.price) : t("gift.included")}</span></span>
    </button>
  );
}

export function GiftBuilder({ options, products }: { options: GiftOpt[]; products: CatalogItem[] }) {
  const { t, tx, to, setCart, explain } = useStore();
  const router = useRouter();
  const of = (k: GiftOpt["kind"]) => options.filter((o) => o.kind === k);
  const [box, setBox] = useState(of("BOX")[0]?.id ?? "");
  const [wrap, setWrap] = useState<string | null>(of("WRAP")[0]?.id ?? null);
  const [card, setCard] = useState<string | null>(of("CARD")[0]?.id ?? null);
  const [pieces, setPieces] = useState<Piece[]>([]);
  const [toName, setTo] = useState("");
  const [message, setMessage] = useState("");
  const [q, setQ] = useState("");
  const [show, setShow] = useState(8);
  const [picking, setPicking] = useState<{ p: CatalogItem; vs: V[] | null } | null>(null);
  const [vid, setVid] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const boxOpt = options.find((o) => o.id === box);
  const space = (boxOpt?.maxItems ?? 0) - pieces.length;
  const total = [box, wrap, card].reduce((s, id) => s + (options.find((o) => o.id === id)?.price ?? 0), 0) + pieces.reduce((s, p) => s + p.price, 0);
  const list = useMemo(() => products.filter((p) => `${p.nameEn} ${p.nameSi ?? ""} ${p.categoryNames.join(" ")}`.toLowerCase().includes(q.trim().toLowerCase())), [products, q]);

  const open = async (p: CatalogItem) => {
    setPicking({ p, vs: null });
    const vs = (await giftVariants(p.slug).catch(() => [])).filter((v) => v.stock > pieces.filter((x) => x.variantId === v.id).length);
    setPicking({ p, vs }); setVid(vs.length === 1 ? vs[0].id : "");
  };
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const p = products.find((x) => x.slug === new URLSearchParams(location.search).get("with"));
    if (p) void open(p);
  });
  const label = (v: V) => [v.color && tx(v.color, v.colorSi), v.size].filter(Boolean).join(", ");

  if (!of("BOX").length) return <p className="py-16">{t("gift.noOptions")}</p>;
  const h = "display text-3xl";
  const num = (n: number) => <span className="mr-3 text-gold-deep">{n}</span>;
  return (
    <div className="mt-10 grid gap-12 lg:grid-cols-[1fr_22rem]">
      <div className="grid gap-14">
        <section><h2 className={h}>{num(1)}{t("gift.step1")}</h2><div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3">{of("BOX").map((o) => <Choice key={o.id} o={o} on={box === o.id} pick={() => setBox(o.id)} sub={t("gift.fits", { n: o.maxItems })} />)}</div></section>
        <section>
          <h2 className={h}>{num(2)}{t("gift.step2")}</h2>
          {!products.length && <p className="mt-5 border border-dashed border-line bg-white/60 p-6 text-muted">{t("gift.noPieces")}</p>}
          {products.length > 0 && <Input type="search" value={q} onChange={(e) => { setQ(e.target.value); setShow(8); }} placeholder={t("gift.search")} aria-label={t("gift.search")} className="mt-5 max-w-sm" />}
          <ul className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
            {list.slice(0, show).map((p) => (
              <li key={p.id} className="flex flex-col"><span className="relative block aspect-[4/5] bg-blush">{p.images[0] && <Img src={p.images[0].url} alt="" fill sizes="(min-width:1024px) 200px, 45vw" className="object-cover" />}</span>
                <span className="mt-2 flex-1 leading-snug">{tx(p.nameEn, p.nameSi)}</span><span className="text-muted">{money(p.price)}</span>
                <Button variant="subtle" size="sm" className="mt-2" disabled={space < 1} onClick={() => open(p)} aria-label={`${t("gift.addPiece")}: ${tx(p.nameEn, p.nameSi)}`}>{t("gift.addPiece")}</Button></li>
            ))}
          </ul>
          {list.length > show && <Button variant="outline" className="mt-6" onClick={() => setShow(show + 8)}>{t("home.viewAll")} ({list.length - show})</Button>}
        </section>
        {of("WRAP").length > 0 && <section><h2 className={h}>{num(3)}{t("gift.step3")}</h2><div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">{of("WRAP").map((o) => <Choice key={o.id} o={o} on={wrap === o.id} pick={() => setWrap(wrap === o.id ? null : o.id)} />)}</div></section>}
        {of("CARD").length > 0 && (
          <section><h2 className={h}>{num(of("WRAP").length ? 4 : 3)}{t("gift.step4")}</h2>
            <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">{of("CARD").map((o) => <Choice key={o.id} o={o} on={card === o.id} pick={() => setCard(card === o.id ? null : o.id)} />)}</div>
            <div className="mt-6 grid gap-4 sm:max-w-lg"><Field label={t("gift.to")}><Input value={toName} maxLength={60} onChange={(e) => setTo(e.target.value)} /></Field>
              {card && <Field label={t("gift.message")} hint={`${t("gift.messageHint")} ${message.length}/300`}><Textarea value={message} maxLength={300} onChange={(e) => setMessage(e.target.value)} /></Field>}</div>
          </section>
        )}
        <section>
          <h2 className={h}>{num(1 + 2 + (of("WRAP").length ? 1 : 0) + (of("CARD").length ? 1 : 0))}{t("gift.preview")}</h2>
          <div className="mt-5">
            {boxOpt && pieces.length > 0 && space >= 0
              ? <GiftPreview key={boxOpt.id} box={boxOpt} boxIndex={of("BOX").indexOf(boxOpt)} wrap={options.find((o) => o.id === wrap) ?? null} card={options.find((o) => o.id === card) ?? null} toName={toName} message={message} images={pieces.flatMap((p) => (p.image ? [p.image] : []))} />
              : <p className="border border-dashed border-line bg-white/60 p-6 text-muted">{t("gift.previewEmpty")}</p>}
          </div>
        </section>
      </div>
      <aside className="on-dark self-start bg-burgundy p-6 text-ivory max-lg:sticky max-lg:bottom-0 max-lg:-mx-[clamp(1.125rem,4vw,3.5rem)] max-lg:p-4 lg:sticky lg:top-24">
        <div className="max-lg:hidden">
          <h2 className="font-display text-2xl text-gold">{t("gift.contents")}</h2>
          <p className="mt-1">{boxOpt?.name}</p>
          <ul className="mt-4 border-t border-gold/30">
            {pieces.map((p) => <li key={p.key} className="flex items-center gap-3 border-b border-gold/30 py-2"><span className="flex-1">{p.name}<span className="block text-[0.95rem] text-ivory/75">{p.label}</span></span><span>{money(p.price)}</span><button className="grid size-10 place-items-center" aria-label={`${t("cart.remove")}: ${p.name}`} onClick={() => setPieces(pieces.filter((x) => x.key !== p.key))}><X className="size-4" /></button></li>)}
            {!pieces.length && <li className="py-4 text-ivory/75">{t("gift.nothing")}</li>}
          </ul>
        </div>
        {pieces.length > 0 && <ul aria-label={t("gift.contents")} className="mb-2 flex gap-2 overflow-x-auto lg:hidden">{pieces.map((p) => <li key={p.key} className="flex shrink-0 items-center border border-gold/40 pl-3 text-[0.95rem]"><span className="max-w-36 truncate">{p.name}</span><button className="grid size-10 place-items-center" aria-label={`${t("cart.remove")}: ${p.name}`} onClick={() => setPieces(pieces.filter((x) => x.key !== p.key))}><X className="size-4" /></button></li>)}</ul>}
        <p className={cn("mt-3 max-lg:mt-0", space < 0 && "text-[#ffc2c9]")} aria-live="polite">{space < 0 ? t("gift.full") : <>{t("gift.spaces", { n: space })}</>}</p>
        <p className="mt-2 flex justify-between font-display text-2xl text-gold"><span>{t("gift.total")}</span><span data-testid="gift-total">{money(total)}</span></p>
        {err && <p role="alert" className="mt-2 text-[#ffc2c9]">{err}</p>}
        <Button variant="gold" className="mt-4 w-full max-lg:mt-2" disabled={busy || space < 0} onClick={async () => {
          if (!pieces.length) return setErr(t("gift.needItem"));
          setBusy(true); setErr("");
          const items = [...pieces.reduce((m, p) => m.set(p.variantId, (m.get(p.variantId) ?? 0) + 1), new Map<string, number>())].map(([variantId, qty]) => ({ variantId, qty }));
          const r = await addGift({ boxId: box, wrapId: wrap, cardId: card, toName, message, items }).catch(() => null);
          if (r?.ok) { setCart(r.count); router.push(to("/cart")); } else { setErr(r ? explain(r) : t("error.generic")); setBusy(false); }
        }}>{t("gift.add")}</Button>
      </aside>
      <Dialog open={!!picking} onOpenChange={(o) => !o && setPicking(null)}>
        <DialogContent title={picking ? tx(picking.p.nameEn, picking.p.nameSi) : ""} closeLabel={t("nav.close")} className="w-[min(26rem,94vw)]">
          {picking?.vs && (picking.vs.length ? (
            <div className="grid gap-4">
              <Field label={t("gift.pick")}><Select value={vid} onChange={(e) => setVid(e.target.value)}><option value="">{t("product.chooseSize")}</option>{picking.vs.map((v) => <option key={v.id} value={v.id}>{label(v)} ({money(v.price)})</option>)}</Select></Field>
              <Button disabled={!vid || space < 1} onClick={() => { const v = picking.vs!.find((x) => x.id === vid)!; setPieces([...pieces, { key: crypto.randomUUID(), variantId: v.id, name: tx(picking.p.nameEn, picking.p.nameSi), label: label(v), price: v.price, image: picking.p.images[0]?.url ?? null }]); setErr(""); setPicking(null); }}>{t("gift.addPiece")}</Button>
            </div>
          ) : <p>{t("product.soldOut")}</p>)}
        </DialogContent>
      </Dialog>
    </div>
  );
}
