import { notFound } from "next/navigation";
import { PurchaseForm } from "@/components/admin/misc";
import { guard, Head, Status } from "@/components/admin/ui";
import { db } from "@/server/db";
import { loadSkus } from "@/server/skus";
export const metadata = { title: "Purchase" };
export default async function Purchase({ params }: { params: Promise<{ id: string }> }) {
  await guard("inventory");
  const { id } = await params;
  const p = id === "new" ? null : await db.purchaseOrder.findUnique({ where: { id }, include: { items: true } });
  if (id !== "new" && !p) notFound();
  const [suppliers, skus] = await Promise.all([db.supplier.findMany({ where: p ? {} : { active: true }, orderBy: { name: "asc" } }), loadSkus(true)]);
  return <><Head title={p ? `PO-${1000 + p.seq}` : "New purchase"} back={{ href: "/admin/purchases", label: "Purchases" }} intro={p && <Status s={p.status} />} /><PurchaseForm key={p?.status ?? "new"} id={p?.id ?? null} suppliers={suppliers} skus={skus} closed={!!p && !["DRAFT", "ORDERED"].includes(p.status)} initial={{ supplierId: p?.supplierId ?? "", note: p?.note ?? "", ordered: p?.status === "ORDERED", items: p?.items.map((i) => ({ variantId: i.variantId, qty: i.qty, unitCost: i.unitCost })) ?? [] }} /></>;
}
