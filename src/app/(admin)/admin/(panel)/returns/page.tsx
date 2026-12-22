import Link from "next/link";
import { ReturnButtons } from "@/components/admin/order-panels";
import { Tabs } from "@/components/admin/kit";
import { DataTable, guard, Head, Status } from "@/components/admin/ui";
import { db } from "@/server/db";
import { getSettings } from "@/server/data";
import { flat, type Search } from "@/server/page-utils";
import { formatDate } from "@/lib/utils";
export const metadata = { title: "Returns" };
export default async function Returns({ searchParams }: { searchParams: Search }) {
  await guard("orders");
  const q = flat(await searchParams), { checkout: c } = await getSettings();
  const rows = await db.returnRequest.findMany({ where: q.view === "closed" ? { status: { in: ["RECEIVED", "REJECTED"] } } : { status: { in: ["REQUESTED", "APPROVED"] } }, orderBy: { createdAt: "desc" }, take: 100, include: { order: { include: { items: true } } } });
  return <><Head title="Returns" intro="Approve a request, book the pieces in when they arrive, then record the refund on the order." /><div className="mb-4"><Tabs name="view" options={[{ value: "", label: "Open" }, { value: "closed", label: "Closed" }]} /></div>
    <DataTable head={["Order", "Pieces", "Reason", "Status", ""]} empty="No returns here.">{rows.map((r) => <tr key={r.id} className="align-top"><td><Link className="font-medium text-burgundy hover:underline" href={`/admin/orders/${r.orderId}`}>{c.orderPrefix}{1000 + r.order.seq}</Link><span className="block text-sm text-muted">{r.order.name}, {formatDate(r.createdAt)}</span></td><td>{(r.items as { orderItemId: string; qty: number }[]).map((i) => { const x = r.order.items.find((y) => y.id === i.orderItemId); return <span key={i.orderItemId} className="block">{i.qty} × {x?.name}, {x?.variantLabel}</span>; })}</td><td className="max-w-xs">{r.reason}{r.staffNote && <span className="block text-sm text-muted">Note: {r.staffNote}</span>}</td><td><Status s={r.status} /></td><td><ReturnButtons id={r.id} status={r.status} /></td></tr>)}</DataTable></>;
}
