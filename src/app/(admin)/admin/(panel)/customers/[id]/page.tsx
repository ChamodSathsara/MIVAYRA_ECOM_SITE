import Link from "next/link";
import { notFound } from "next/navigation";
import { CustomerForm } from "@/components/admin/misc";
import { DataTable, guard, Head, Panel, Status } from "@/components/admin/ui";
import { db } from "@/server/db";
import { getSettings } from "@/server/data";
import { formatDate, money } from "@/lib/utils";
export const metadata = { title: "Customer" };
export default async function Customer({ params }: { params: Promise<{ id: string }> }) {
  await guard("customers");
  const u = await db.user.findFirst({ where: { id: (await params).id, role: "CUSTOMER" }, include: { orders: { orderBy: { createdAt: "desc" } }, addresses: true } });
  if (!u) notFound();
  const { checkout: c } = await getSettings();
  return <><Head title={u.name} back={{ href: "/admin/customers", label: "Customers" }} intro={`${u.email}${u.phone ? `, ${u.phone.replace(/^94/, "0")}` : ""}. Joined ${formatDate(u.createdAt)}.`} /><div className="grid items-start gap-5 xl:grid-cols-[1.6fr_1fr]"><DataTable head={["Order", "Date", "Status", "Total"]} right={[3]} empty="No orders yet.">{u.orders.map((o) => <tr key={o.id}><td><Link className="text-burgundy hover:underline" href={`/admin/orders/${o.id}`}>{c.orderPrefix}{1000 + o.seq}</Link></td><td>{formatDate(o.createdAt)}</td><td><Status s={o.status} /></td><td className="text-right">{money(o.total)}</td></tr>)}</DataTable><div className="grid gap-5"><Panel title="Account"><CustomerForm id={u.id} note={u.adminNote ?? ""} disabled={u.disabled} /></Panel><Panel title="Addresses">{u.addresses.length ? u.addresses.map((a) => <p key={a.id} className="mb-3"><strong className="font-medium">{a.label}</strong><br />{a.line1}, {a.city}, {a.district}</p>) : <p className="text-muted">None saved.</p>}</Panel></div></div></>;
}
