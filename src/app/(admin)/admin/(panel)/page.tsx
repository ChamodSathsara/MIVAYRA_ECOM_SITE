import Link from "next/link";
import { BarChart, RangePicker } from "@/components/admin/kit";
import { DataTable, guard, Head, Panel, Status } from "@/components/admin/ui";
import { can } from "@/server/auth";
import { db } from "@/server/db";
import { getSettings } from "@/server/data";
import { mailReady } from "@/server/mail";
import { flat, type Search } from "@/server/page-utils";
import { readRange, summary } from "@/server/reports";
import { cloudinaryReady } from "@/server/storage";
import { formatDate, money } from "@/lib/utils";
export const metadata = { title: "Dashboard" };

export default async function Dashboard({ searchParams }: { searchParams: Search }) {
  const user = await guard();
  if (!can(user, "dashboard")) return <Head title={`Hello, ${user.name}`} intro="Choose a section from the menu." />;
  const r = readRange(flat(await searchParams)), fin = can(user, "finance");
  const [s, low, latest, settings] = await Promise.all([
    summary(r),
    db.$queryRaw<{ id: string; sku: string; name: string; label: string; stock: number }[]>`SELECT v."id", v."sku", p."nameEn" AS name, concat_ws(', ', nullif(v."colorName", ''), v."size") AS label, v."stock" FROM "Variant" v JOIN "Product" p ON p."id" = v."productId" WHERE v."active" AND p."status" = 'ACTIVE' AND v."stock" <= v."lowStockAt" ORDER BY v."stock", p."nameEn" LIMIT 8`,
    db.order.findMany({ orderBy: { createdAt: "desc" }, take: 6 }), getSettings(),
  ]);
  const todo = [
    !settings.store.whatsapp && ["Add your WhatsApp number to show the order buttons", "/admin/settings"], !settings.checkout.bankDetails && ["Add your bank details to offer bank transfers", "/admin/settings?group=checkout"],
    !cloudinaryReady() && ["Connect Cloudinary before you put the site online", null], !mailReady() && ["Connect email to send order confirmations and password resets", null],
  ].filter((x): x is [string, string | null] => !!x);
  const tile = (l: string, v: string, sub?: string) => <div key={l} className="border bg-white p-4"><p className="text-muted">{l}</p><p className="mt-1 font-display text-2xl">{v}</p>{sub && <p className="text-sm text-muted">{sub}</p>}</div>;
  const top = s.products.slice(0, 6), best = top[0]?.sales || 1;
  return (
    <>
      <Head title="Dashboard" action={<RangePicker {...r} />} />
      {todo.length > 0 && can(user, "settings") && <Panel title="Finish setting up" className="mb-5 bg-blush"><ul className="grid gap-1">{todo.map(([t, h]) => <li key={t}>{h ? <Link className="link" href={h}>{t}</Link> : <>{t} <span className="text-muted">(see README.md)</span></>}</li>)}</ul></Panel>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{tile("Sales", money(s.sales), `${money(s.collected)} paid so far`)}{tile("Orders", String(s.orderCount), `${s.units} pieces`)}{tile("Average order", money(s.average))}{fin ? tile("Net profit", money(s.net), `after ${money(s.expenses)} expenses`) : tile("Discounts given", money(s.discounts))}</div>
      <div className="mt-5 grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <Panel title="Sales by day"><BarChart label="Sales by day" data={s.days.map((d) => ({ day: d.day, value: d.sales, extra: `${d.orders} ${d.orders === 1 ? "order" : "orders"}` }))} /></Panel>
        <Panel title="Top products">{top.length ? <ol className="grid gap-3">{top.map((p) => <li key={p.name}><div className="flex justify-between gap-3"><span>{p.name}</span><span className="whitespace-nowrap">{money(p.sales)} <span className="text-muted">({p.qty})</span></span></div><div className="mt-1 h-1.5 bg-blush"><div className="h-full rounded-r-sm bg-[#7a1c3d]" style={{ width: `${(p.sales / best) * 100}%` }} /></div></li>)}</ol> : <p className="text-muted">No sales in these dates.</p>}</Panel>
        <div><h2 className="mb-3 font-display text-xl">Latest orders</h2><DataTable head={["Order", "Customer", "Status", "Total"]} right={[3]} empty="Your first order will show up here.">{latest.map((o) => <tr key={o.id}><td><Link className="font-medium text-burgundy hover:underline" href={`/admin/orders/${o.id}`}>{settings.checkout.orderPrefix}{1000 + o.seq}</Link><span className="block text-sm text-muted">{formatDate(o.createdAt, "en", true)}</span></td><td>{o.name}</td><td><Status s={o.status} /></td><td className="text-right">{money(o.total)}</td></tr>)}</DataTable></div>
        <div><h2 className="mb-3 font-display text-xl">Running low</h2><DataTable head={["Piece", "Left"]} right={[1]} empty="Everything is well stocked.">{low.map((v) => <tr key={v.id}><td><Link className="hover:underline" href={`/admin/inventory?q=${encodeURIComponent(v.sku)}`}>{v.name}</Link><span className="block text-sm text-muted">{v.label}</span></td><td className="text-right">{v.stock}</td></tr>)}</DataTable></div>
      </div>
    </>
  );
}
