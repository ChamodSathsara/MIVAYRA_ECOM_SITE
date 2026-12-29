import { ProductTable } from "@/components/admin/product-list";
import { Pager, SearchBox, Tabs } from "@/components/admin/kit";
import { guard, Head, LinkButton, PAGE, pageOf } from "@/components/admin/ui";
import { db } from "@/server/db";
import { flat, type Search } from "@/server/page-utils";
import type { Prisma } from "@/generated/prisma/client";
export const metadata = { title: "Products" };
export default async function Products({ searchParams }: { searchParams: Search }) {
  await guard("catalog");
  const q = flat(await searchParams), page = pageOf(q);
  const status = ["ACTIVE", "DRAFT", "ARCHIVED"].includes(q.status ?? "") ? (q.status as "ACTIVE") : undefined;
  const text = { contains: q.q, mode: "insensitive" as const };
  const where: Prisma.ProductWhereInput = { status: status ?? { not: "ARCHIVED" }, ...(q.q ? { OR: [{ code: text }, { nameEn: text }, { nameSi: text }, { slug: text }, { variants: { some: { sku: text } } }] } : {}) };
  const [rows, total, counts] = await Promise.all([db.product.findMany({ where, orderBy: { updatedAt: "desc" }, take: PAGE, skip: (page - 1) * PAGE, include: { images: { orderBy: { sortOrder: "asc" }, take: 1 }, variants: true, categories: { include: { category: true } } } }), db.product.count({ where }), db.product.groupBy({ by: ["status"], _count: true })]);
  const n = (s: string) => counts.find((c) => c.status === s)?._count ?? 0;
  return (
    <>
      <Head title="Products" action={<LinkButton href="/admin/products/new">Add a product</LinkButton>} />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><Tabs name="status" options={[{ value: "", label: "All", count: n("ACTIVE") + n("DRAFT") }, { value: "ACTIVE", label: "Live", count: n("ACTIVE") }, { value: "DRAFT", label: "Drafts", count: n("DRAFT") }, { value: "ARCHIVED", label: "Archived", count: n("ARCHIVED") }]} /><SearchBox placeholder="Search by name or item code" /></div>
      {rows.length ? <ProductTable key={rows.map((r) => r.id).join()} rows={rows.map((p) => ({ id: p.id, code: p.code, name: p.nameEn, image: p.images[0]?.url ?? null, status: p.status, price: p.price, stock: p.variants.reduce((s, v) => s + v.stock, 0), low: p.variants.some((v) => v.active && v.stock <= v.lowStockAt), categories: p.categories.map((c) => c.category.nameEn).join(", "), sold: p.soldCount }))} /> : <p className="border bg-white p-12 text-center text-muted">No products here.</p>}
      <Pager page={page} pages={Math.ceil(total / PAGE)} />
    </>
  );
}
