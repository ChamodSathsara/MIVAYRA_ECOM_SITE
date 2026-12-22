import Link from "next/link";
import { notFound } from "next/navigation";
import { Img } from "@/components/image";
import { NotePanel, PaymentPanel, StatusPanel } from "@/components/admin/order-panels";
import { guard, Head, LinkButton, Panel, say, Status } from "@/components/admin/ui";
import { can } from "@/server/auth";
import { db } from "@/server/db";
import { getSettings } from "@/server/data";
import { NEXT_STATUS } from "@/server/orders";
import { formatDate, money } from "@/lib/utils";
export const metadata = { title: "Order" };
export default async function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await guard("orders", "payments");
  const o = await db.order.findUnique({ where: { id: (await params).id }, include: { items: { orderBy: { giftKey: "asc" } }, events: { orderBy: { createdAt: "desc" } }, payments: { orderBy: { createdAt: "desc" } }, refunds: true, returns: true } });
  if (!o) notFound();
  const { checkout: c } = await getSettings(), number = c.orderPrefix + (1000 + o.seq);
  const row = (a: string, b: React.ReactNode) => <div className="flex justify-between gap-4 py-1"><dt className="text-muted">{a}</dt><dd className="text-right">{b}</dd></div>;
  return (
    <>
      <Head title={number} back={{ href: "/admin/orders", label: "Orders" }} intro={<>{formatDate(o.createdAt, "en", true)} <Status s={o.status} /> <Status s={o.paymentStatus} /></>} action={<><LinkButton variant="outline" href={`/order/${o.token}`}>Customer&apos;s view</LinkButton><a className="inline-flex min-h-9 items-center border border-burgundy px-3.5 text-burgundy" href={`https://wa.me/${o.phone}?text=${encodeURIComponent(`Hello ${o.name}, this is MIVAYRA about your order ${number}.`)}`} target="_blank" rel="noreferrer">Message on WhatsApp</a></>} />
      <div className="grid items-start gap-5 xl:grid-cols-[1.7fr_1fr]">
        <div className="grid gap-5">
          <Panel title="Items"><ul>{o.items.map((i) => { const g = i.gift as { box: string; wrap?: string; card?: string; toName?: string; message?: string } | null; return <li key={i.id} className="flex gap-3 border-b py-3 last:border-0"><span className="relative block h-16 w-13 shrink-0 bg-blush">{i.image && <Img src={i.image} alt="" fill sizes="52px" className="object-cover" />}</span><div className="flex-1"><p className="font-medium">{i.productId && can(user, "catalog") ? <Link href={`/admin/products/${i.productId}`} className="hover:underline">{i.name}</Link> : i.name}</p><p className="text-muted">{[i.variantLabel, i.sku].filter(Boolean).join(", ")}</p>{i.giftKey && !g && <p className="text-sm text-burgundy">Goes inside the gift box</p>}{g && <p className="mt-1 bg-blush p-2">{g.toName && <>For {g.toName}. </>}{g.message ? <>Card says: “{g.message}”</> : "No card message."}</p>}{i.returnedQty > 0 && <p className="text-sm text-danger">{i.returnedQty} returned</p>}</div><span className="whitespace-nowrap">{i.qty} × {money(i.unitPrice)}</span></li>; })}</ul>
            <dl className="ml-auto mt-3 max-w-xs">{row("Goods", money(o.subtotal))}{o.bundleDiscount > 0 && row("Bundle saving", `−${money(o.bundleDiscount)}`)}{o.couponDiscount > 0 && row(`Coupon ${o.couponCode}`, `−${money(o.couponDiscount)}`)}{row("Delivery", money(o.deliveryFee))}<div className="mt-1 border-t pt-2 text-lg font-medium">{row("Total", money(o.total))}</div>{o.refunded > 0 && row("Refunded", `−${money(o.refunded)}`)}</dl></Panel>
          <Panel title="History"><ol className="grid gap-2">{o.events.map((e) => <li key={e.id} className="flex flex-wrap justify-between gap-x-4 border-b pb-2 last:border-0"><span><span className="font-medium">{say(e.status)}</span>{e.note && <span className="text-muted">: {e.note}</span>}</span><span className="text-sm text-muted">{formatDate(e.createdAt, "en", true)}{e.by && `, ${e.by}`}</span></li>)}</ol></Panel>
        </div>
        <div className="grid gap-5">
          {can(user, "orders") && <Panel title="Next step"><StatusPanel key={o.status} id={o.id} next={NEXT_STATUS[o.status]} courier={o.courier ?? ""} trackingNo={o.trackingNo ?? ""} /></Panel>}
          <Panel title={`Payment: ${say(o.paymentMethod)}`}><PaymentPanel key={`${o.paymentStatus}${o.refunded}`} id={o.id} status={o.paymentStatus} left={o.total - o.refunded} slipId={o.payments.find((p) => p.slipKey)?.id ?? null} canPay={can(user, "payments")} />{o.refunds.map((r) => <p key={r.id} className="mt-2 text-sm text-muted">{money(r.amount)} by {r.method.toLowerCase()}, {formatDate(r.createdAt)}{r.reason && `: ${r.reason}`}</p>)}</Panel>
          <Panel title="Deliver to">{o.surprise && <p className="mb-3 bg-[#f7e6bd] p-3 font-medium">Surprise gift. Only call the person who ordered.</p>}<p>{o.recipientName ?? o.name}<br />{o.line1}{o.line2 && `, ${o.line2}`}<br />{o.city}, {o.district}</p>{o.recipientPhone && <p className="mt-1">Recipient: {o.recipientPhone.replace(/^94/, "0")}</p>}{o.deliveryDate && <p className="mt-2">Wanted on {formatDate(o.deliveryDate)}</p>}{o.trackingNo && <p className="mt-2">{o.courier} {o.trackingNo}</p>}{o.note && <p className="mt-3 border-l-2 border-gold pl-3">{o.note}</p>}</Panel>
          <Panel title="Ordered by"><p>{o.name}<br /><a className="link" href={`tel:+${o.phone}`}>{o.phone.replace(/^94/, "0")}</a>{o.email && <><br />{o.email}</>}</p>{o.userId && can(user, "customers") && <Link className="link mt-2 inline-block" href={`/admin/customers/${o.userId}`}>Customer record</Link>}</Panel>
          <Panel title="Private note"><NotePanel id={o.id} note={o.staffNote ?? ""} /></Panel>
        </div>
      </div>
    </>
  );
}
