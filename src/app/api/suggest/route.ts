import { getCatalog, getCategories } from "@/server/data";
import { filterCatalog, searchScore } from "@/lib/search";

export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").slice(0, 80);
  if (q.trim().length < 2) return Response.json({ products: [], categories: [], total: 0 });
  const [items, cats] = await Promise.all([getCatalog(), getCategories()]);
  const r = filterCatalog(items, { q });
  return Response.json({
    total: r.total,
    products: r.items.slice(0, 5).map((p) => ({ slug: p.slug, nameEn: p.nameEn, nameSi: p.nameSi, price: p.price, image: p.images[0]?.url ?? null })),
    categories: cats.filter((c) => searchScore({ nameEn: c.nameEn, nameSi: c.nameSi, shortEn: "", shortSi: "", tags: [], keywords: [], categoryNames: [], skus: [] }, q) > 0).slice(0, 3).map((c) => ({ slug: c.slug, nameEn: c.nameEn, nameSi: c.nameSi })),
  });
}
