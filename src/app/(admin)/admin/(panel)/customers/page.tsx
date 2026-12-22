import Link from "next/link";
import { Pager, SearchBox } from "@/components/admin/kit";
import { Badge } from "@/components/ui/badge";
import { DataTable, guard, Head, PAGE, pageOf } from "@/components/admin/ui";
import { db } from "@/server/db";
import { flat, type Search } from "@/server/page-utils";
import { formatDate, money } from "@/lib/utils";
export const metadata = { title: "Customers" };
export default async function Customers({ searchParams }: { searchParams: Search }) {
  await guard("customers");
  const q = flat(await searchParams), page = pageOf(q), text = { contains: q.q, mode: "insensitive" as const };
  const where = { role: "CUSTOMER" as const, ...(q.q ? { OR: [{ name: text }, { email: text }, { phone: text }] } : {}) };
  const [rows, n] = await Promise.all([db.user.findMany({ where, orderBy: { createdAt: "desc" }, take: PAGE, skip: (page - 1) * PAGE, include: { orders: { where: { status: { not: "CANCELLED" } }, select: { total: true, refunded: true } } } }), db.user.count({ where })]);
  return <><Head title="Customers" intro="People with an account. Guests who ordered without one are in the customer report." /><div className="mb-4 flex"><SearchBox placeholder="Name, email or phone" /></div><DataTable head={["Name", "Email", "Phone", "Joined", "Orders", "Spent"]} right={[4, 5]} empty="No customers match.">{rows.map((u) => <tr key={u.id}><td><Link className="font-medium text-burgundy hover:underline" href={`/admin/customers/${u.id}`}>{u.name}</Link> {u.disabled && <Badge tone="bad">Off</Badge>}</td><td>{u.email}</td><td>{u.phone?.replace(/^94/, "0")}</td><td>{formatDate(u.createdAt)}</td><td className="text-right">{u.orders.length}</td><td className="text-right">{money(u.orders.reduce((s, o) => s + o.total - o.refunded, 0))}</td></tr>)}</DataTable><Pager page={page} pages={Math.ceil(n / PAGE)} /></>;
}
