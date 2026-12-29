import type { CatalogItem } from "@/server/data";

const norm = (s: string) => s.toLowerCase().normalize("NFKC").replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();

/** True when a and b differ by at most one typo (insert, delete, replace). */
export function nearly(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1 || a.length < 4) return false;
  let i = 0, j = 0, edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

export function searchScore(item: Pick<CatalogItem, "nameEn" | "nameSi" | "shortEn" | "shortSi" | "tags" | "keywords" | "categoryNames" | "skus">, query: string) {
  const terms = norm(query).split(" ").filter(Boolean);
  if (!terms.length) return 1;
  // A product or item code typed with or without its dash, e.g. "MV-1001" or "mv1001".
  const compact = query.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (compact.length > 3 && item.skus.some((k) => k.toLowerCase().replace(/[^a-z0-9]/g, "").startsWith(compact))) return 100;
  const name = norm(`${item.nameEn} ${item.nameSi ?? ""}`);
  const extra = norm([...item.tags, ...item.keywords, ...item.categoryNames].join(" "));
  const text = norm(`${item.shortEn ?? ""} ${item.shortSi ?? ""}`);
  const skus = item.skus.map((s) => s.toLowerCase());
  let score = 0;
  for (const t of terms) {
    const words = `${name} ${extra}`.split(" ");
    const s =
      (skus.some((k) => k.includes(t) && t.length > 2) ? 12 : 0) +
      (name.split(" ").includes(t) ? 10 : name.includes(t) ? 7 : 0) +
      (extra.includes(t) ? 5 : 0) +
      (text.includes(t) ? 2 : 0);
    if (s) score += s;
    else if (words.some((w) => nearly(t, w))) score += 2;
    else return 0; // every word must match something
  }
  return score;
}

export type ListingQuery = { q?: string; category?: string; size?: string; color?: string; min?: string; max?: string; sale?: string; stock?: string; sort?: string; page?: string };
export const PAGE_SIZE = 12;

export function filterCatalog(items: CatalogItem[], query: ListingQuery) {
  const list = (v?: string) => (v ? v.split(",").filter(Boolean) : []);
  const sizes = list(query.size), colors = list(query.color);
  const min = Number(query.min) || 0, max = Number(query.max) || Infinity;
  let out = items.map((i) => ({ i, score: query.q ? searchScore(i, query.q) : 1 })).filter((x) => x.score > 0);
  out = out.filter(({ i }) =>
    (!sizes.length || sizes.some((s) => i.sizes.includes(s))) &&
    (!colors.length || colors.some((c) => i.colors.some((k) => k.name === c))) &&
    i.price >= min && i.price <= max && (!query.sale || i.off > 0) && (!query.stock || i.inStock));
  const by: Record<string, (a: CatalogItem, b: CatalogItem) => number> = {
    new: (a, b) => b.publishedAt.localeCompare(a.publishedAt),
    popular: (a, b) => b.soldCount - a.soldCount,
    rating: (a, b) => b.ratingAvg - a.ratingAvg || b.ratingCount - a.ratingCount,
    "price-asc": (a, b) => a.price - b.price,
    "price-desc": (a, b) => b.price - a.price,
  };
  const cmp = by[query.sort ?? ""];
  out.sort((a, b) => (cmp ? cmp(a.i, b.i) : query.q ? b.score - a.score : Number(b.i.featured) - Number(a.i.featured) || by.new(a.i, b.i)));
  const total = out.length;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, Number(query.page) || 1));
  return { items: out.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((x) => x.i), total, page, pages };
}
