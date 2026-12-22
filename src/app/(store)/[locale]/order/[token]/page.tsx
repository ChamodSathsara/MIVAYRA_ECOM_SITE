import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Check } from "lucide-react";
import { Img } from "@/components/image";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CancelButton, ReturnForm, SlipForm } from "@/components/store/order-actions";
import { TrackView } from "@/components/store/analytics";
import { WhatsAppButton } from "@/components/store/bits";
import { getSettings } from "@/server/data";
import { db } from "@/server/db";
import { asLocale, type Search } from "@/server/page-utils";
import { abs } from "@/server/seo";
import { href, type MessageKey } from "@/i18n";
import { getT } from "@/i18n/server";
import { checkoutHash, payhereConfig, payhereReady } from "@/lib/payhere";
import { cn, formatDate, money } from "@/lib/utils";

export const dynamic = "force-dynamic";
// The address holds a private key, so it must not be indexed or passed on to other sites.
export const metadata: Metadata = { title: "Order", robots: { index: false, follow: false }, referrer: "no-referrer" };
const STEPS = ["PENDING", "CONFIRMED", "PACKED", "SHIPPED", "DELIVERED"] as const;

export default async function OrderPage({ params, searchParams }: { params: Promise<{ locale: string; token: string }>; searchParams: Search }) {
  const { locale: l, token } = await params, locale = asLocale(l);
  const o = await db.order.findUnique({ where: { token }, include: { items: true, events: { where: { public: true }, orderBy: { createdAt: "asc" } }, returns: { orderBy: { createdAt: "desc" } } } });
  if (!o) notFound();
  const [{ checkout: c }, t, q] = [await getSettings(), await getT(locale), await searchParams];
  const number = c.orderPrefix + (1000 + o.seq);
  const at = (s: string) => o.events.find((e) => e.status === s)?.createdAt;
  const step = STEPS.indexOf(o.status as never);
  const open = !["CANCELLED", "RETURNED"].includes(o.status);
  const canReturn = o.status === "DELIVERED" && !!o.deliveredAt && Date.now() < o.deliveredAt.getTime() + c.returnDays * 86_400_000 && !o.returns.some((r) => ["REQUESTED", "APPROVED"].includes(r.status));
  const payhere = open && o.paymentMethod === "PAYHERE" && ["UNPAID", "FAILED"].includes(o.paymentStatus) && payhereReady();
  const ph = payhereConfig();
  const [first, ...rest] = o.name.split(" ");
  const fields = payhere ? {
    merchant_id: ph.merchantId, return_url: abs(href(locale, `/order/${o.token}`)), cancel_url: abs(href(locale, `/order/${o.token}`)), notify_url: abs("/api/payhere/notify"),
    // Nothing about the products is passed on: bank statements and receipts only show the order number.
    order_id: o.id, items: `Order ${number}`, currency: "LKR", amount: o.total.toFixed(2), first_name: first, last_name: rest.join(" ") || "-", email: o.email ?? "", phone: o.phone, address: o.line1, city: o.city, country: "Sri Lanka", hash: checkoutHash(ph.merchantId, o.id, o.total, "LKR", ph.secret),
  } : null;
  const row = (a: string, b: string) => <div className="flex justify-between gap-4 py-1.5"><dt>{a}</dt><dd>{b}</dd></div>;
  return (
    <div className="wrap max-w-5xl pt-12">
      <h1 className="display text-4xl sm:text-6xl">{q.new ? t("order.thanks", { name: first }) : `${t("order.number")} ${number}`}</h1>
      <p className="mt-4 text-lg">{q.new && <>{t("order.received")} {t("order.number")}: <strong data-testid="order-number" className="font-medium">{number}</strong>. </>}<span className="text-muted">{t("order.keep")}</span></p>

      {open && o.paymentMethod === "BANK_TRANSFER" && ["UNPAID", "REVIEW"].includes(o.paymentStatus) && (
        <section className="mt-8 bg-blush p-6"><h2 className="font-display text-2xl">{t("order.bankTitle")}</h2>
          {o.paymentStatus === "REVIEW" ? <p className="mt-2">{t("order.slipReceived")}</p> : <><p className="mt-2">{t("order.bankText", { amount: money(o.total), number })}</p><p className="mt-4 whitespace-pre-line bg-ivory p-4">{c.bankDetails}</p><WhatsAppButton text={t("wa.slip", { number, amount: money(o.total) })} label={t("order.slipWhatsapp")} className="mt-4" /><SlipForm token={o.token} /></>}
        </section>
      )}
      {fields && <section className="mt-8 bg-blush p-6"><p>{o.paymentStatus === "FAILED" && <strong className="mb-1 block font-medium text-danger">{t("pay.FAILED")}</strong>}{t("order.payText", { amount: money(o.total) })}</p><form method="post" action={ph.url} className="mt-4">{Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}<Button type="submit" size="lg">{t("order.payNow")}</Button></form></section>}

      <div className="mt-12 grid gap-12 md:grid-cols-[1fr_20rem]">
        <div>
          <h2 className="display text-3xl">{t("order.status")}</h2>
          {open ? <ol className="mt-5">{STEPS.map((s, i) => (
            <li key={s} aria-current={i === step ? "step" : undefined} className="relative flex gap-4 pb-6 last:pb-0">
              {i < 4 && <span className={cn("absolute left-[0.95rem] top-8 h-full w-px", i < step ? "bg-burgundy" : "bg-line")} />}
              <span className={cn("relative grid size-8 shrink-0 place-items-center rounded-full border", i <= step ? "border-burgundy bg-burgundy text-gold" : "border-line bg-ivory")}>{i <= step && <Check className="size-4" />}</span>
              <div><p className={cn("pt-1", i <= step ? "font-medium" : "text-muted")}>{t(`status.${s}`)}</p>{at(s) && <p className="text-muted">{formatDate(at(s)!, locale, true)}</p>}{s === "SHIPPED" && o.trackingNo && <p>{o.courier && `${t("order.courier")}: ${o.courier}. `}{t("order.tracking")}: {o.trackingNo}</p>}</div>
            </li>))}</ol> : <Badge tone="bad" className="mt-4">{t(`status.${o.status}`)}</Badge>}

          <h2 className="display mt-12 text-3xl">{t("order.items")}</h2>
          <ul className="mt-4 border-t">{o.items.map((i) => { const g = i.gift as { toName?: string; message?: string } | null; return (
            <li key={i.id} className="flex gap-4 border-b py-4">{i.image ? <span className="relative block h-20 w-16 shrink-0 bg-blush"><Img src={i.image} alt="" fill sizes="64px" className="object-cover" /></span> : <span className="w-16" />}<div className="flex-1"><p className="font-medium">{i.name}</p><p className="text-muted">{i.variantLabel} ×{i.qty}</p>{g?.message && <p className="font-display italic">“{g.message}”</p>}</div><span>{money(i.unitPrice * i.qty)}</span></li>); })}</ul>
          {o.returns.length > 0 && <><h2 className="display mt-12 text-2xl">{t("order.returns")}</h2><ul className="mt-3">{o.returns.map((r) => <li key={r.id} className="flex justify-between border-b py-3"><span>{formatDate(r.createdAt, locale)}</span><Badge>{t(`return.${r.status}` as MessageKey)}</Badge></li>)}</ul></>}
        </div>
        <aside className="grid content-start gap-7">
          <dl className="bg-white p-5">{row(t("cart.subtotal"), money(o.subtotal))}{o.bundleDiscount > 0 && row(t("cart.bundle"), `−${money(o.bundleDiscount)}`)}{o.couponDiscount > 0 && row(t("cart.coupon", { code: o.couponCode ?? "" }), `−${money(o.couponDiscount)}`)}{row(t("cart.delivery"), o.deliveryFee ? money(o.deliveryFee) : t("cart.free"))}<div className="mt-2 flex justify-between border-t pt-3 font-display text-xl"><dt>{t("cart.total")}</dt><dd>{money(o.total)}</dd></div><div className="mt-3 flex justify-between"><dt>{t("order.paymentStatus")}</dt><dd>{t(`pay.${o.paymentStatus}`)}</dd></div></dl>
          <div><h2 className="font-display text-xl">{t("order.deliverTo")}</h2><p className="mt-1 text-muted">{o.recipientName ?? o.name}<br />{o.line1}{o.line2 && `, ${o.line2}`}<br />{o.city}, {o.district}</p></div>
          <div className="grid gap-3"><WhatsAppButton text={t("wa.order", { number })} label={t("order.whatsapp")} />{canReturn && <ReturnForm token={o.token} items={o.items.filter((i) => i.productId && i.qty > i.returnedQty).map((i) => ({ id: i.id, name: i.name, label: i.variantLabel, max: i.qty - i.returnedQty }))} />}{o.status === "PENDING" && ["UNPAID", "FAILED"].includes(o.paymentStatus) && <CancelButton token={o.token} />}</div>
        </aside>
      </div>
      {q.new && <TrackView event="purchase" data={{ currency: "LKR", value: o.total, transaction_id: number, items: o.items.map((i) => ({ item_id: i.productId ?? "gift", item_name: i.name, price: i.unitPrice, quantity: i.qty })) }} />}
    </div>
  );
}
