import Link from "next/link";
import { DataTable, guard, Head, LinkButton, Status } from "@/components/admin/ui";
import { db } from "@/server/db";
import { formatDate, money } from "@/lib/utils";
export const metadata = { title: "Purchases" };
export default async function Purchases() {
  await guard("inventory");
  const rows = await db.purchaseOrder.findMany({ orderBy: { createdAt: "desc" }, take: 200, include: { supplier: true, items: true } });
  return <><Head title="Purchases" intro="Record what you order from suppliers. Receiving a purchase adds it to stock and updates your costs." action={<LinkButton href="/admin/purchases/new">New purchase</LinkButton>} /><DataTable head={["Purchase", "Supplier", "Date", "Pieces", "Status", "Total"]} right={[3, 5]} empty={<>No purchases yet. <Link className="link" href="/admin/r/suppliers">Add a supplier</Link> first.</>}>{rows.map((p) => <tr key={p.id}><td><Link className="font-medium text-burgundy hover:underline" href={`/admin/purchases/${p.id}`}>PO-{1000 + p.seq}</Link></td><td>{p.supplier.name}</td><td>{formatDate(p.createdAt)}</td><td className="text-right">{p.items.reduce((s, i) => s + i.qty, 0)}</td><td><Status s={p.status} /></td><td className="text-right">{money(p.total)}</td></tr>)}</DataTable></>;
}
