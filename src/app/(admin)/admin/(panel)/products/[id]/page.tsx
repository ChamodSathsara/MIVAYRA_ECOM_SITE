import { notFound } from "next/navigation";
import { ProductEditor, type ProductForm } from "@/components/admin/product-form";
import { guard, Head, LinkButton } from "@/components/admin/ui";
import { db } from "@/server/db";
import { getSettings } from "@/server/data";
import { loadRelations } from "@/server/relations";
import { SITE_URL } from "@/server/seo";
import type { SeoData } from "@/lib/seo-score";
export const metadata = { title: "Product" };
export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  await guard("catalog");
  const { id } = await params;
  const p = id === "new" ? null : await db.product.findUnique({ where: { id }, include: { images: { orderBy: { sortOrder: "asc" } }, variants: { orderBy: { sortOrder: "asc" } }, categories: { orderBy: { primary: "desc" } }, related: true } });
  if (id !== "new" && !p) notFound();
  const n = (x?: number | null) => (x == null ? "" : String(x));
  const initial: ProductForm = {
    code: p?.code ?? "", nameEn: p?.nameEn ?? "", nameSi: p?.nameSi ?? "", slug: p?.slug ?? "", shortEn: p?.shortEn ?? "", shortSi: p?.shortSi ?? "", descEn: p?.descEn ?? "", descSi: p?.descSi ?? "", careEn: p?.careEn ?? "", careSi: p?.careSi ?? "", status: p?.status ?? "DRAFT",
    price: n(p?.price), compareAt: n(p?.compareAt), cost: n(p?.cost ?? 0), tags: p?.tags ?? [], keywords: p?.keywords ?? [], featured: p?.featured ?? false, bestSeller: p?.bestSeller ?? false, isFree: p?.isFree ?? false, giftBoxOk: p?.giftBoxOk ?? true, videoUrl: p?.videoUrl ?? "", sizeGuideId: p?.sizeGuideId ?? null,
    publishedAt: new Date((p?.publishedAt ?? new Date()).getTime() + 5.5 * 3_600_000).toISOString().slice(0, 16), categoryIds: p?.categories.map((c) => c.categoryId) ?? [], relatedIds: p?.related.map((r) => r.id) ?? [], seo: (p?.seo ?? {}) as SeoData,
    images: p?.images.map((i) => ({ url: i.url, alt: i.alt, altSi: i.altSi, colorName: i.colorName })) ?? [],
    variants: p?.variants.map((v) => ({ id: v.id, sku: v.sku, size: v.size, colorName: v.colorName, colorNameSi: v.colorNameSi, colorHex: v.colorHex, price: n(v.price), stock: n(v.stock), lowStockAt: n(v.lowStockAt), active: v.active })) ?? [],
  };
  const naughty = await db.category.findUnique({ where: { slug: "the-naughty-list" }, select: { id: true } });
  const options = await loadRelations(new Set(["categories", "products", "sizeGuides"]));
  options.products = options.products.filter((o) => o.id !== id);
  const { seo } = await getSettings();
  return <><Head title={p?.nameEn ?? "New product"} back={{ href: "/admin/products", label: "Products" }} action={p?.status === "ACTIVE" && <LinkButton variant="outline" href={`/product/${p.slug}`}>View on website</LinkButton>} /><ProductEditor key={`${id}-${p?.updatedAt.getTime()}`} id={p?.id ?? null} initial={initial} options={options} siteUrl={SITE_URL} suffix={seo.titleSuffix} naughtyId={naughty?.id ?? null} /></>;
}
