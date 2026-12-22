import Link from "next/link";
import { Pager, Tabs } from "@/components/admin/kit";
import { DataTable, guard, Head, PAGE, pageOf, say, Status } from "@/components/admin/ui";
import { db } from "@/server/db";
import { getSettings } from "@/server/data";
import { flat, type Search } from "@/server/page-utils";
import { formatDate, money } from "@/lib/utils";
export const metadata = { title: "Payments" };
export default async function Payments({ searchParams }: { searchParams: Search }) {
  await guard("payments");
  const q = flat(await searchParams), page = pageOf(q), { checkout: c } = await getSettings(), nav = <div className="mb-4"><Tabs name="view" options={[{ value: "", label: "Slips to check" }, { value: "paid", label: "Received" }, { value: "due", label: "Not paid" }, { value: "refunds", label: "Refunds" }]} /></div>;
  const no = (s: number) => c.orderPrefix + (1000 + s), link = (id: string, s: number) => <Link href={`/admin/orders/${id}`} className="font-medium text-burgundy hover:underline">{no(s)}</Link>;
  if (q.view === "refunds") {
    const [rows, n] = await Promise.all([db.refund.findMany({ orderBy: { createdAt: "desc" }, include: { order: true }, take: PAGE, skip: (page - 1) * PAGE }), db.refund.count()]);
    return <><Head title="Payments" />{nav}<DataTable head={["Order", "Customer", "Date", "How", "Reason", "Amount"]} right={[5]} empty="No refunds yet.">{rows.map((r) => <tr key={r.id}><td>{link(r.orderId, r.order.seq)}</td><td>{r.order.name}</td><td>{formatDate(r.createdAt)}</td><td>{r.method}</td><td>{r.reason}</td><td className="text-right">{money(r.amount)}</td></tr>)}</DataTable><Pager page={page} pages={Math.ceil(n / PAGE)} /></>;
  }
  if (q.view === "due") {
    const where = { paymentStatus: { in: ["UNPAID" as const, "FAILED" as const] }, status: { notIn: ["CANCELLED" as const, "RETURNED" as const] } };
    const [rows, n] = await Promise.all([db.order.findMany({ where, orderBy: { createdAt: "desc" }, take: PAGE, skip: (page - 1) * PAGE }), db.order.count({ where })]);
    return <><Head title="Payments" />{nav}<DataTable head={["Order", "Customer", "Method", "Order status", "Amount"]} right={[4]} empty="Everything has been paid.">{rows.map((o) => <tr key={o.id}><td>{link(o.id, o.seq)}</td><td>{o.name}</td><td>{say(o.paymentMethod)}</td><td><Status s={o.status} /></td><td className="text-right">{money(o.total)}</td></tr>)}</DataTable><Pager page={page} pages={Math.ceil(n / PAGE)} /></>;
  }
  const where = { status: q.view === "paid" ? ("PAID" as const) : ("REVIEW" as const) };
  const [rows, n] = await Promise.all([db.payment.findMany({ where, orderBy: { createdAt: "desc" }, include: { order: true }, take: PAGE, skip: (page - 1) * PAGE }), db.payment.count({ where })]);
  return <><Head title="Payments" />{nav}<DataTable head={["Order", "Customer", "Date", "Method", "Reference", "Amount"]} right={[5]} empty={q.view ? "No payments yet." : "No slips are waiting."}>{rows.map((p) => <tr key={p.id}><td>{link(p.orderId, p.order.seq)}</td><td>{p.order.name}</td><td>{formatDate(p.createdAt, "en", true)}</td><td>{say(p.method)}</td><td>{p.reference}{p.slipKey && <a className="link ml-2" target="_blank" rel="noreferrer" href={`/api/admin/slip?id=${p.id}`}>Slip</a>}</td><td className="text-right">{money(p.amount)}</td></tr>)}</DataTable><Pager page={page} pages={Math.ceil(n / PAGE)} /></>;
}
