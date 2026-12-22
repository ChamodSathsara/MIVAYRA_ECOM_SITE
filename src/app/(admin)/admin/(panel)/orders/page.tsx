import Link from "next/link";
import { Pager, SearchBox, Tabs } from "@/components/admin/kit";
import { DataTable, guard, Head, LinkButton, PAGE, pageOf, say, Status } from "@/components/admin/ui";
import { db } from "@/server/db";
import { getSettings } from "@/server/data";
import { flat, type Search } from "@/server/page-utils";
import { formatDate, money } from "@/lib/utils";
import type { OrderStatus, Prisma } from "@/generated/prisma/client";
export const metadata = { title: "Orders" };
const ALL: OrderStatus[] = ["PENDING", "CONFIRMED", "PACKED", "SHIPPED", "DELIVERED", "CANCELLED", "RETURNED"];
export default async function Orders({ searchParams }: { searchParams: Search }) {
  await guard("orders");
  const q = flat(await searchParams), page = pageOf(q), { checkout: c } = await getSettings();
  const status = ALL.find((s) => s === q.status), digits = (q.q ?? "").replace(/\D/g, ""), text = { contains: q.q, mode: "insensitive" as const };
  const where: Prisma.OrderWhereInput = { ...(status ? { status } : {}), ...(q.q ? { OR: [{ name: text }, { city: text }, { trackingNo: text }, ...(digits.length > 2 && digits.length < 9 ? [{ seq: Number(digits) - 1000 }] : []), ...(digits.length > 4 ? [{ phone: { contains: digits.replace(/^0/, "") } }] : [])] } : {}) };
  const [rows, total, counts] = await Promise.all([db.order.findMany({ where, orderBy: { createdAt: "desc" }, take: PAGE, skip: (page - 1) * PAGE, include: { _count: { select: { items: true } } } }), db.order.count({ where }), db.order.groupBy({ by: ["status"], _count: true })]);
  return (
    <>
      <Head title="Orders" action={<LinkButton href="/admin/orders/new">New order</LinkButton>} />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><Tabs name="status" options={[{ value: "", label: "All" }, ...ALL.map((s) => ({ value: s, label: say(s), count: counts.find((x) => x.status === s)?._count ?? 0 }))]} /><SearchBox placeholder="Order number, name or phone" /></div>
      <DataTable head={["Order", "Customer", "District", "Status", "Payment", "Total"]} right={[5]} empty={q.q || status ? "No orders match." : "Your first order will show up here."}>
        {rows.map((o) => <tr key={o.id}><td><Link href={`/admin/orders/${o.id}`} className="font-medium text-burgundy hover:underline">{c.orderPrefix}{1000 + o.seq}</Link><span className="block text-sm text-muted">{formatDate(o.createdAt, "en", true)}{o.source !== "WEB" && `, ${say(o.source)}`}</span></td><td>{o.name}<span className="block text-sm text-muted">{o.phone.replace(/^94/, "0")}</span></td><td>{o.district}</td><td><Status s={o.status} /></td><td><Status s={o.paymentStatus} /><span className="block text-sm text-muted">{say(o.paymentMethod)}</span></td><td className="whitespace-nowrap text-right">{money(o.total)}</td></tr>)}
      </DataTable>
      <Pager page={page} pages={Math.ceil(total / PAGE)} />
    </>
  );
}
