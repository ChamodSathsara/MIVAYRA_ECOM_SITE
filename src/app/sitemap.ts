import type { MetadataRoute } from "next";
import { getCategories, getPages, getPageSeo, getPosts, getSettings } from "@/server/data";
import { abs } from "@/server/seo";
import { href } from "@/i18n";
import { db } from "@/server/db";
import { unstable_cache } from "next/cache";
import type { SeoData } from "@/lib/seo-score";

export const revalidate = 300;
const products = unstable_cache(async () =>
  (await db.product.findMany({ where: { status: "ACTIVE", publishedAt: { lte: new Date() } }, select: { slug: true, nameSi: true, updatedAt: true, seo: true, images: { orderBy: { sortOrder: "asc" }, take: 3, select: { url: true } } } }))
    .map((p) => ({ slug: p.slug, si: !!p.nameSi, seo: p.seo as SeoData, updatedAt: p.updatedAt.toISOString(), images: p.images.map((i) => i.url) })), ["sitemap-products"], { tags: ["catalog"], revalidate: 300 });

/** Every address here is one we want indexed: pages marked noindex or with another canonical are left out. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { seo } = await getSettings();
  if (!seo.indexable) return [];
  const [items, cats, posts, pages] = await Promise.all([products(), getCategories(), getPosts(), getPages()]);
  const fixed = ["/", "/shop", "/gift-box", "/gift-finder", "/size-guide", "/blog"];
  const fixedSeo = await Promise.all(fixed.map((p) => getPageSeo(p)));
  type Row = { path: string; si: boolean; updated?: string; images?: string[] };
  const rows: Row[] = [
    ...fixed.filter((_, i) => !fixedSeo[i].noindex && !fixedSeo[i].canonical).map((path) => ({ path, si: true })),
    ...cats.filter((c) => !c.seo.noindex && !c.seo.canonical).map((c) => ({ path: `/category/${c.slug}`, si: !!c.nameSi, updated: c.updatedAt, images: c.image ? [c.image] : [] })),
    ...items.filter((p) => !p.seo.noindex && !p.seo.canonical).map((p) => ({ path: `/product/${p.slug}`, si: p.si, updated: p.updatedAt, images: p.images })),
    ...posts.filter((p) => !p.noindex).map((p) => ({ path: `/blog/${p.slug}`, si: p.hasSi, updated: p.updatedAt, images: p.cover ? [p.cover] : [] })),
    ...pages.filter((p) => !p.noindex).map((p) => ({ path: `/pages/${p.slug}`, si: !!(p.titleSi && p.contentSi), updated: p.updatedAt })),
  ];
  return rows.flatMap((r) => {
    const languages = { en: abs(r.path), ...(r.si ? { si: abs(href("si", r.path)) } : {}), "x-default": abs(r.path) };
    const base = { lastModified: r.updated, alternates: { languages }, images: r.images?.map(abs) };
    return [{ url: abs(r.path), ...base }, ...(r.si ? [{ url: abs(href("si", r.path)), ...base }] : [])];
  });
}
