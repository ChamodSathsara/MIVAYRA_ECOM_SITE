"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Img } from "@/components/image";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import { applyCoupon, cartCount, removeGift, setQty } from "@/server/actions/store";
import { WhatsAppButton } from "./bits";
import { QtyInput } from "./product-panel";
import { useStore } from "./provider";
import { LoginDialog } from "./login-dialog";
import { money } from "@/lib/utils";
import type { PublicCart } from "@/server/cart";

export function Totals({ cart, district }: { cart: PublicCart; district?: boolean }) {
  const { t, tx } = useStore();
  const x = cart.totals;
  const row = (l: string, v: string, k = l) => <div key={k} className="flex justify-between gap-4 py-1.5"><dt>{l}</dt><dd className="whitespace-nowrap">{v}</dd></div>;
  return (
    <dl>
      {row(t("cart.subtotal"), money(x.subtotal))}
      {x.bundles.map((b) => row(`${t("cart.bundle")}: ${tx(b.name, b.nameSi)}`, `−${money(b.amount)}`))}
      {cart.couponCode && !x.couponProblem && row(t("cart.coupon", { code: cart.couponCode }), x.couponDiscount ? `−${money(x.couponDiscount)}` : t("cart.free"))}
      {row(t("cart.delivery"), x.deliveryFee === null ? t("cart.deliveryLater") : x.deliveryFee ? money(x.deliveryFee) : t("cart.free"))}
      <div className="mt-2 flex justify-between border-t border-burgundy/40 pt-3 font-display text-2xl"><dt>{t("cart.total")}</dt><dd data-testid="cart-total">{money(x.total)}</dd></div>
      {district && x.freeDeliveryGap !== null && x.freeDeliveryGap > 0 && <p className="mt-2 text-muted">{t("checkout.freeGap", { amount: money(x.freeDeliveryGap) })}</p>}
    </dl>
  );
}

export function CartPage({ cart }: { cart: PublicCart }) {
  const { t, tx, to, explain, setCart, me } = useStore();
  const router = useRouter();
  const [busy, start] = useTransition();
  const [code, setCode] = useState("");
  const [ask, setAsk] = useState(false);
  const run = (fn: () => ReturnType<typeof setQty>, ok?: string) => start(async () => {
    const r = await fn().catch(() => null);
    if (!r?.ok) toast.error(r ? explain(r) : t("error.generic")); else if (ok) toast.success(ok);
    setCart(await cartCount());
    router.refresh();
  });
  if (!cart.lines.length && !cart.gifts.length)
    return <div className="py-16 text-center"><p className="display text-3xl">{t("cart.empty")}</p><p className="mt-3 text-muted">{t("cart.emptyHint")}</p><div className="mt-7 flex flex-wrap justify-center gap-3"><Link href={to("/shop")} className={buttonVariants()}>{t("nav.shop")}</Link><Link href={to("/gift-box")} className={buttonVariants({ variant: "outline" })}>{t("home.buildBox")}</Link></div></div>;

  const label = (l: PublicCart["lines"][number]) => [l.color && tx(l.color, l.colorSi), l.size].filter(Boolean).join(", ");
  const Line = ({ l, inGift }: { l: PublicCart["lines"][number]; inGift?: boolean }) => (
    <li className="flex gap-4 border-b py-5">
      <Link href={to(`/product/${l.slug}`)} className="relative block h-[7.5rem] w-24 shrink-0 bg-blush">{l.image && <Img src={l.image} alt="" fill sizes="96px" className="object-cover" />}</Link>
      <div className="min-w-0 flex-1">
        <div className="flex justify-between gap-3"><Link href={to(`/product/${l.slug}`)} className="font-medium hover:text-burgundy">{tx(l.nameEn, l.nameSi)}</Link><span className="whitespace-nowrap">{l.unit === 0 ? t("product.free") : money(l.unit * l.qty)}</span></div>
        <p className="text-muted">{label(l)}</p>
        {l.code && <p className="text-sm text-muted">{t("product.code")}: {l.code}</p>}
        {!l.available && <p role="alert" className="mt-1 text-danger">{l.stock ? t("cart.stockChanged", { n: l.stock }) : t("cart.soldOutLine")}</p>}
        <div className="mt-3 flex items-center justify-between">
          {inGift ? <span>× {l.qty}</span> : <QtyInput value={l.qty} max={Math.min(20, Math.max(l.stock, 1))} onChange={(n) => run(() => setQty(l.id, n))} label={t("product.qty")} />}
          <button className="grid size-11 place-items-center text-muted hover:text-danger" aria-label={`${t("cart.remove")}: ${tx(l.nameEn, l.nameSi)}`} onClick={() => run(() => setQty(l.id, 0))}><Trash2 className="size-5" /></button>
        </div>
      </div>
    </li>
  );
  const wa = [t("wa.cart"), ...cart.lines.filter((l) => !l.giftId).map((l) => `• ${l.nameEn}, ${[l.color, l.size].filter(Boolean).join(", ")} ×${l.qty} (${l.code ? `${l.code} / ` : ""}${l.sku})`),
    ...cart.gifts.flatMap((g) => [`• ${t("cart.giftBox")}: ${g.box.nameEn}${g.wrap ? `, ${g.wrap.nameEn}` : ""}${g.card ? `, ${g.card.nameEn}` : ""}`, ...cart.lines.filter((l) => l.giftId === g.id).map((l) => `   – ${l.nameEn}, ${[l.color, l.size].filter(Boolean).join(", ")} ×${l.qty} (${l.sku})`)]),
    `${t("cart.total")}: ${money(cart.totals.total)}`].join("\n");
  return (
    <div className="mt-8 grid gap-12 lg:grid-cols-[1fr_24rem]" aria-busy={busy}>
      <div>
        <ul className="border-t">{cart.lines.filter((l) => !l.giftId).map((l) => <Line key={l.id} l={l} />)}</ul>
        {cart.gifts.map((g) => (
          <section key={g.id} className="mt-6 bg-blush p-5">
            <div className="flex items-start justify-between gap-4"><div><h2 className="font-display text-xl">{t("cart.giftBox")}: {tx(g.box.nameEn, g.box.nameSi)}</h2><p className="text-muted">{[g.toName && t("cart.giftTo", { name: g.toName }), g.wrap && tx(g.wrap.nameEn, g.wrap.nameSi), g.card && tx(g.card.nameEn, g.card.nameSi)].filter(Boolean).join(", ")}</p>{g.message && <p className="mt-2 font-display italic">“{g.message}”</p>}</div>
              <div className="flex items-center gap-1"><span className="whitespace-nowrap">{g.fee ? money(g.fee) : t("gift.included")}</span><button className="grid size-11 place-items-center text-muted hover:text-danger" aria-label={`${t("cart.remove")}: ${t("cart.giftBox")}`} onClick={() => run(() => removeGift(g.id))}><Trash2 className="size-5" /></button></div></div>
            {!g.ok && <p role="alert" className="mt-2 text-danger">{t("cart.unavailable")}</p>}
            <ul>{cart.lines.filter((l) => l.giftId === g.id).map((l) => <Line key={l.id} l={l} inGift />)}</ul>
          </section>
        ))}
      </div>
      <aside className="self-start bg-white p-6 lg:sticky lg:top-24">
        <Totals cart={cart} />
        {cart.couponCode ? <p className="mt-3 flex items-center justify-between gap-2"><span className={cart.totals.couponProblem ? "text-danger" : ""}>{cart.totals.couponProblem ? `${cart.couponCode}: ${t(`coupon.${cart.totals.couponProblem}`, { min: money(cart.couponMin) })}` : cart.couponCode}</span><button className="link min-h-11" onClick={() => run(() => applyCoupon(""), t("cart.couponRemoved"))}>{t("cart.remove")}</button></p> : (
          <form className="mt-5 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (code.trim()) run(() => applyCoupon(code), t("cart.couponApplied")); }}><Input value={code} onChange={(e) => setCode(e.target.value)} aria-label={t("cart.couponLabel")} placeholder={t("cart.couponLabel")} autoComplete="off" /><Button type="submit" variant="outline" className="min-h-12">{t("cart.apply")}</Button></form>
        )}
        {cart.problems ? <Button size="lg" className="mt-5 w-full" disabled>{t("cart.checkout")}</Button> : me.ready && !me.signedIn ? <><Button size="lg" className="mt-5 w-full" onClick={() => setAsk(true)}>{t("cart.checkout")}</Button><LoginDialog open={ask} onOpenChange={setAsk} next={to("/checkout")} /></> : <Link href={to("/checkout")} className={buttonVariants({ size: "lg", className: "mt-5 w-full" })}>{t("cart.checkout")}</Link>}
        <WhatsAppButton text={wa} label={t("cart.whatsapp")} className="mt-3 w-full" />
      </aside>
    </div>
  );
}
