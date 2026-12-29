import Link from "next/link";
import { StockButton } from "@/components/admin/misc";
import { Pager, SearchBox, Tabs } from "@/components/admin/kit";
import { Badge } from "@/components/ui/badge";
import { DataTable, guard, Head, PAGE, pageOf } from "@/components/admin/ui";
import { db } from "@/server/db";
import { flat, type Search } from "@/server/page-utils";
import { formatDate } from "@/lib/utils";
import type { Prisma } from "@/generated/prisma/client";
export const metadata = { title: "Inventory" };
export default async function Inventory({ searchParams }: { searchParams: Search }) {
  await guard("inventory");
  const q = flat(await searchParams), page = pageOf(q), text = { contains: q.q, mode: "insensitive" as const };
  const nav = <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><Tabs name="view" options={[{ value: "", label: "All stock" }, { value: "low", label: "Running low" }, { value: "out", label: "Sold out" }, { value: "history", label: "History" }]} /><SearchBox placeholder="Product or item code" /></div>;
  const match: Prisma.VariantWhereInput = q.q ? { OR: [{ sku: text }, { product: { nameEn: text } }, { product: { code: text } }] } : {};
  if (q.view === "history") {
    const where = { variant: match };
    const [rows, n] = await Promise.all([db.stockMovement.findMany({ where, orderBy: { createdAt: "desc" }, include: { variant: { include: { product: true } } }, take: PAGE, skip: (page - 1) * PAGE }), db.stockMovement.count({ where })]);
    return <><Head title="Inventory" />{nav}<DataTable head={["When", "Item", "Change", "Reason", "By"]} right={[2]} empty="No stock changes yet.">{rows.map((m) => <tr key={m.id}><td className="whitespace-nowrap">{formatDate(m.createdAt, "en", true)}</td><td>{m.variant.product.nameEn}<span className="block text-sm text-muted">{m.variant.sku}</span></td><td className={`text-right ${m.delta < 0 ? "text-danger" : "text-ok"}`}>{m.delta > 0 && "+"}{m.delta}</td><td>{m.reason}{m.ref && ` (${/^\d+$/.test(m.ref) ? `order ${1000 + Number(m.ref)}` : m.ref})`}</td><td>{m.by}</td></tr>)}</DataTable><Pager page={page} pages={Math.ceil(n / PAGE)} /></>;
  }
  const where: Prisma.VariantWhereInput = { ...match, product: { status: { not: "ARCHIVED" } }, ...(q.q ? { AND: [match] } : {}), ...(q.view === "low" ? { stock: { gt: 0, lte: db.variant.fields.lowStockAt } } : q.view === "out" ? { stock: 0 } : {}) };
  const [rows, n] = await Promise.all([db.variant.findMany({ where, include: { product: true }, orderBy: [{ product: { nameEn: "asc" } }, { sortOrder: "asc" }], take: PAGE, skip: (page - 1) * PAGE }), db.variant.count({ where })]);
  return <><Head title="Inventory" />{nav}<DataTable head={["Item", "Product code", "Item code", "In stock", "Low at", ""]} right={[3, 4]} empty="Nothing here.">{rows.map((v) => { const name = `${v.product.nameEn}, ${[v.colorName, v.size].filter(Boolean).join(", ")}`; return <tr key={v.id}><td><Link href={`/admin/products/${v.productId}`} className="hover:underline">{name}</Link></td><td>{v.product.code ?? "—"}</td><td>{v.sku}</td><td className="text-right">{v.stock === 0 ? <Badge tone="bad">Sold out</Badge> : v.stock <= v.lowStockAt ? <Badge tone="warn">{v.stock} left</Badge> : v.stock}</td><td className="text-right">{v.lowStockAt}</td><td className="text-right"><StockButton id={v.id} name={name} stock={v.stock} /></td></tr>; })}</DataTable><Pager page={page} pages={Math.ceil(n / PAGE)} /></>;
}
