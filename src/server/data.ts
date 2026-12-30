import "server-only";
import { cache } from "react";
import { revalidateTag, unstable_cache } from "next/cache";
import { db } from "./db";
import { defaultSettings, SETTING_GROUPS, type SettingGroup, type Settings } from "@/lib/settings-schema";
import { isLive, salePrice, freeSale, type Promo } from "@/lib/pricing";
import type { SeoData } from "@/lib/seo-score";
import type { SizeRow } from "@/lib/sizing";

/** One tag per area. Saving anything in the admin clears the matching tag, which refreshes pages, SEO tags and the sitemap. */
export type Tag = "settings" | "catalog" | "content" | "blog" | "reviews";
export const refresh = (...tags: Tag[]) => tags.forEach((t) => revalidateTag(t, { expire: 0 }));
const TTL = 300; // seconds; lets scheduled posts, banners and promotions start on time without a save
const cached = <A extends unknown[], R>(fn: (...a: A) => Promise<R>, key: string, tags: Tag[]) => cache(unstable_cache(fn, [key], { tags, revalidate: TTL }));

// ───── settings ─────
export const getSettings = cached(async (): Promise<Settings> => {
  const rows = await db.setting.findMany({ where: { key: { in: Object.keys(SETTING_GROUPS) } } });
  const out = {} as Record<string, unknown>;
  for (const g of Object.keys(SETTING_GROUPS) as SettingGroup[]) out[g] = { ...defaultSettings(g), ...((rows.find((r) => r.key === g)?.value as object) ?? {}) };
  return out as Settings;
}, "settings", ["settings"]);

export const getWording = cached(async () => {
  const row = await db.setting.findUnique({ where: { key: "wording" } });
  return (row?.value ?? {}) as Record<string, { en?: string; si?: string }>;
}, "wording", ["settings"]);

// ───── catalogue ─────
export type Img = { url: string; alt: string; altSi: string | null; colorName: string | null };
export type CatalogItem = {
  id: string; code: string | null; slug: string; nameEn: string; nameSi: string | null; shortEn: string | null; shortSi: string | null;
  price: number; was: number | null; off: number; basePrice: number; fromPrice: boolean; images: Img[];
  colors: { name: string; nameSi: string | null; hex: string }[]; sizes: string[]; inStock: boolean; skus: string[];
  tags: string[]; keywords: string[]; categoryIds: string[]; categoryNames: string[]; featured: boolean; bestSeller: boolean;
  giftBoxOk: boolean; isFree: boolean; soldCount: number; ratingAvg: number; ratingCount: number; publishedAt: string;
};
export type CategoryRow = { id: string; slug: string; nameEn: string; nameSi: string | null; descEn: string | null; descSi: string | null; image: string | null; imageAlt: string | null; featured: boolean; parentId: string | null; seo: SeoData; updatedAt: string };

export const getCategories = cached(async (): Promise<CategoryRow[]> => {
  const rows = await db.category.findMany({ where: { hidden: false }, orderBy: [{ sortOrder: "asc" }, { nameEn: "asc" }] });
  const visible = new Set(rows.map((r) => r.id));
  return rows
    .filter((r) => !r.parentId || visible.has(r.parentId)) // a hidden parent hides its children
    .map((r) => ({ id: r.id, slug: r.slug, nameEn: r.nameEn, nameSi: r.nameSi, descEn: r.descEn, descSi: r.descSi, image: r.image, imageAlt: r.imageAlt, featured: r.featured, parentId: r.parentId, seo: r.seo as SeoData, updatedAt: r.updatedAt.toISOString() }));
}, "categories", ["catalog"]);

export const getPromotions = cached(async (): Promise<Promo[]> =>
  (await db.promotion.findMany({ where: { active: true } })).map((p) => ({ id: p.id, nameEn: p.nameEn, nameSi: p.nameSi, percent: p.percent, categoryId: p.categoryId, startsAt: p.startsAt?.toISOString() ?? null, endsAt: p.endsAt?.toISOString() ?? null })), "promotions", ["catalog"]);

/** A product counts for its own categories and all of their parents. */
export function withParents(ids: string[], cats: { id: string; parentId: string | null }[]) {
  const out = new Set(ids);
  for (const id of ids) {
    let p = cats.find((c) => c.id === id)?.parentId;
    while (p && !out.has(p)) { out.add(p); p = cats.find((c) => c.id === p)?.parentId ?? null; }
  }
  return [...out];
}
export const uncachedCategoryTree = () => db.category.findMany({ select: { id: true, parentId: true } });

const SIZE_ORDER = ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL"];
export const bySize = (a: string, b: string) => {
  const i = SIZE_ORDER.indexOf(a), j = SIZE_ORDER.indexOf(b);
  return i >= 0 && j >= 0 ? i - j : i >= 0 ? -1 : j >= 0 ? 1 : a.localeCompare(b, "en", { numeric: true });
};

/**
 * Compact index of every live product. Listing, search, filters and the gift finder run on it in memory,
 * so filtering never queries the database.
 */
export const getCatalog = cached(async (): Promise<CatalogItem[]> => {
  const [rows, cats, promos] = await Promise.all([
    db.product.findMany({
      where: { status: "ACTIVE", publishedAt: { lte: new Date() } },
      include: { images: { orderBy: { sortOrder: "asc" } }, variants: { where: { active: true }, orderBy: { sortOrder: "asc" } }, categories: { include: { category: true } } },
      orderBy: { publishedAt: "desc" },
    }),
    uncachedCategoryTree(),
    getPromotions(),
  ]);
  return rows.map((p) => {
    const categoryIds = withParents(p.categories.map((c) => c.categoryId), cats);
    const variantPrices = p.variants.map((v) => v.price ?? p.price);
    const base = variantPrices.length ? Math.min(...variantPrices) : p.price;
    const sale = p.isFree ? freeSale(base) : salePrice(base, p.compareAt, categoryIds, promos);
    const colors = [...new Map(p.variants.filter((v) => v.colorName).map((v) => [v.colorName, { name: v.colorName, nameSi: v.colorNameSi, hex: v.colorHex }])).values()];
    return {
      id: p.id, code: p.code, slug: p.slug, nameEn: p.nameEn, nameSi: p.nameSi, shortEn: p.shortEn, shortSi: p.shortSi,
      price: sale.price, was: sale.was, off: sale.off, basePrice: base, fromPrice: new Set(variantPrices).size > 1,
      images: p.images.slice(0, 2).map((i) => ({ url: i.url, alt: i.alt, altSi: i.altSi, colorName: i.colorName })),
      colors, sizes: [...new Set(p.variants.map((v) => v.size))].sort(bySize), inStock: p.variants.some((v) => v.stock > 0), skus: [...(p.code ? [p.code] : []), ...p.variants.map((v) => v.sku)],
      tags: p.tags, keywords: p.keywords, categoryIds, categoryNames: p.categories.flatMap((c) => [c.category.nameEn, c.category.nameSi ?? ""]),
      featured: p.featured, bestSeller: p.bestSeller, giftBoxOk: p.giftBoxOk, isFree: p.isFree, soldCount: p.soldCount, ratingAvg: p.ratingAvg, ratingCount: p.ratingCount, publishedAt: p.publishedAt.toISOString(),
    };
  });
}, "catalog", ["catalog"]);

export type VariantView = { id: string; sku: string; size: string; color: string; colorSi: string | null; hex: string; price: number; was: number | null; stock: number };
export const getProduct = cached(async (slug: string) => {
  const p = await db.product.findFirst({
    where: { slug, status: "ACTIVE", publishedAt: { lte: new Date() } },
    include: {
      images: { orderBy: { sortOrder: "asc" } }, variants: { where: { active: true }, orderBy: { sortOrder: "asc" } }, sizeGuide: true,
      categories: { orderBy: { primary: "desc" } }, related: { select: { id: true } }, bundleItems: { select: { bundleId: true } },
    },
  });
  if (!p) return null;
  const categoryIds = withParents(p.categories.map((c) => c.categoryId), await uncachedCategoryTree());
  const promos = await getPromotions();
  const variants: VariantView[] = p.variants.map((v) => {
    const s = p.isFree ? freeSale(v.price ?? p.price) : salePrice(v.price ?? p.price, p.compareAt, categoryIds, promos);
    return { id: v.id, sku: v.sku, size: v.size, color: v.colorName, colorSi: v.colorNameSi, hex: v.colorHex, price: s.price, was: s.was, stock: v.stock };
  });
  return {
    id: p.id, code: p.code, slug: p.slug, nameEn: p.nameEn, nameSi: p.nameSi, shortEn: p.shortEn, shortSi: p.shortSi, descEn: p.descEn, descSi: p.descSi, careEn: p.careEn, careSi: p.careSi,
    videoUrl: p.videoUrl, seo: p.seo as SeoData, tags: p.tags, ratingAvg: p.ratingAvg, ratingCount: p.ratingCount, giftBoxOk: p.giftBoxOk, isFree: p.isFree,
    images: p.images.map((i): Img => ({ url: i.url, alt: i.alt, altSi: i.altSi, colorName: i.colorName })),
    variants, categoryIds, primaryCategoryId: p.categories[0]?.categoryId ?? null, relatedIds: p.related.map((r) => r.id), bundleIds: p.bundleItems.map((b) => b.bundleId),
    sizeGuide: p.sizeGuide ? { name: p.sizeGuide.name, noteEn: p.sizeGuide.noteEn, noteSi: p.sizeGuide.noteSi, rows: p.sizeGuide.rows as SizeRow[] } : null,
    updatedAt: p.updatedAt.toISOString(),
  };
}, "product", ["catalog", "reviews"]);
export type ProductView = NonNullable<Awaited<ReturnType<typeof getProduct>>>;

export const getReviews = cached(async (productId: string | null, take: number) =>
  (await db.review.findMany({
    where: { status: "APPROVED", ...(productId ? { productId } : { rating: { gte: 4 } }), product: { status: "ACTIVE" } },
    orderBy: { createdAt: "desc" }, take, include: { product: { select: { slug: true, nameEn: true, nameSi: true } } },
  })).map((r) => ({
    id: r.id, name: r.anonymous ? null : r.name, rating: r.rating, title: r.title, body: r.body, images: r.images, verified: r.verified, reply: r.reply,
    createdAt: r.createdAt.toISOString(), product: r.product,
  })), "reviews", ["reviews", "catalog"]);
export type ReviewView = Awaited<ReturnType<typeof getReviews>>[number];

export const getBundles = cached(async () =>
  (await db.bundle.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" }, include: { items: true } })).map((b) => ({
    id: b.id, nameEn: b.nameEn, nameSi: b.nameSi, descEn: b.descEn, descSi: b.descSi, percent: b.percent, productIds: b.items.map((i) => i.productId),
  })), "bundles", ["catalog"]);

export const getSizeGuides = cached(async () =>
  (await db.sizeGuide.findMany({ orderBy: { sortOrder: "asc" } })).map((g) => ({ id: g.id, name: g.name, noteEn: g.noteEn, noteSi: g.noteSi, rows: g.rows as SizeRow[] })), "size-guides", ["catalog"]);

export const getGiftOptions = cached(async () =>
  db.giftOption.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { price: "asc" }] }), "gift-options", ["catalog"]);
export const getGiftQuestions = cached(async () => db.giftQuestion.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }), "gift-questions", ["content"]);
export const getZones = cached(async () => db.deliveryZone.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }), "zones", ["settings"]);

// ───── content ─────
const allBanners = cached(async () =>
  (await db.banner.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } })).map((b) => ({ ...b, startsAt: b.startsAt?.toISOString() ?? null, endsAt: b.endsAt?.toISOString() ?? null })), "banners", ["content"]);
export const getBanners = async (placement: string) => (await allBanners()).filter((b) => b.placement === placement && isLive(b));
export const getHomeSections = cached(async () => db.homeSection.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }), "home", ["content"]);
export const getNav = cached(async (menu: string) =>
  db.navItem.findMany({ where: { menu, active: true, parentId: null }, orderBy: { sortOrder: "asc" }, include: { children: { where: { active: true }, orderBy: { sortOrder: "asc" } } } }), "nav", ["content"]);
export const getPage = cached(async (slug: string) => {
  const p = await db.page.findFirst({ where: { slug, published: true } });
  return p && { ...p, seo: p.seo as SeoData, updatedAt: p.updatedAt.toISOString() };
}, "page", ["content"]);
export const getPages = cached(async () =>
  (await db.page.findMany({ where: { published: true } })).map((p) => ({ slug: p.slug, titleSi: p.titleSi, contentSi: p.contentSi ? "1" : null, noindex: !!(p.seo as SeoData).noindex, updatedAt: p.updatedAt.toISOString() })), "pages", ["content"]);
export const getPageSeo = cached(async (path: string) => ((await db.pageSeo.findUnique({ where: { path } }))?.seo ?? {}) as SeoData, "page-seo", ["content"]);

const livePost = () => ({ OR: [{ status: "PUBLISHED" as const }, { status: "SCHEDULED" as const }], publishAt: { lte: new Date() } });
export const getPosts = cached(async () =>
  (await db.blogPost.findMany({ where: livePost(), orderBy: { publishAt: "desc" }, include: { category: true } })).map((p) => ({
    id: p.id, slug: p.slug, titleEn: p.titleEn, titleSi: p.titleSi, excerptEn: p.excerptEn, excerptSi: p.excerptSi, hasSi: !!(p.titleSi && p.contentSi), cover: p.cover, coverAlt: p.coverAlt, author: p.author, tags: p.tags,
    category: p.category && { slug: p.category.slug, nameEn: p.category.nameEn, nameSi: p.category.nameSi }, noindex: !!(p.seo as SeoData).noindex, publishAt: p.publishAt.toISOString(), updatedAt: p.updatedAt.toISOString(),
  })), "posts", ["blog"]);
export type PostCard = Awaited<ReturnType<typeof getPosts>>[number];
export const getPost = cached(async (slug: string) => {
  const p = await db.blogPost.findFirst({ where: { slug, ...livePost() }, include: { category: true, products: { select: { id: true } } } });
  return p && { ...p, seo: p.seo as SeoData, publishAt: p.publishAt.toISOString(), createdAt: p.createdAt.toISOString(), updatedAt: p.updatedAt.toISOString(), productIds: p.products.map((x) => x.id) };
}, "post", ["blog"]);

export const findRedirect = cached(async (path: string) => (await db.redirect.findUnique({ where: { fromPath: path } }))?.toPath ?? null, "redirect", ["catalog", "content", "blog"]);
