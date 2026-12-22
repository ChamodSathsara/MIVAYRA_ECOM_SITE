import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs, JsonLd } from "@/components/store/json-ld";
import { ProductGrid } from "@/components/store/bits";
import { ProductPanel } from "@/components/store/product-panel";
import { Reviews } from "@/components/store/reviews";
import { TrackView } from "@/components/store/analytics";
import { getBundles, getCatalog, getCategories, getProduct, getReviews, getSettings } from "@/server/data";
import { asLocale, redirectOr404 } from "@/server/page-utils";
import { abs, pageMeta } from "@/server/seo";
import { href, pick } from "@/i18n";
import { getT } from "@/i18n/server";
import { stripHtml } from "@/lib/utils";

export const revalidate = 300;
export const generateStaticParams = async () => (await getCatalog().catch(() => [])).slice(0, 200).map((p) => ({ slug: p.slug }));
type P = { params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale: l, slug } = await params, locale = asLocale(l);
  const p = await getProduct(slug);
  if (!p) return redirectOr404(locale, `/product/${slug}`);
  return pageMeta({ locale, path: `/product/${slug}`, title: pick(locale, p.nameEn, p.nameSi), description: pick(locale, p.shortEn || p.descEn, p.shortSi || p.descSi), seo: p.seo, image: p.images[0]?.url, hasSi: !!p.nameSi });
}

export default async function ProductPage({ params }: P) {
  const { locale: l, slug } = await params, locale = asLocale(l);
  const p = await getProduct(slug);
  if (!p) return redirectOr404(locale, `/product/${slug}`);
  const [cats, catalog, reviews, bundles, settings, t] = await Promise.all([getCategories(), getCatalog(), getReviews(p.id, 50), getBundles(), getSettings(), getT(locale)]);
  const tx = (en?: string | null, si?: string | null) => pick(locale, en, si);
  const cat = cats.find((c) => c.id === p.primaryCategoryId);
  const parent = cat && cats.find((c) => c.id === cat.parentId);
  const name = tx(p.nameEn, p.nameSi);
  const chosen = p.relatedIds.map((id) => catalog.find((c) => c.id === id)).filter((x) => !!x);
  const similar = catalog.filter((c) => c.id !== p.id && !p.relatedIds.includes(c.id) && c.categoryIds.some((x) => p.categoryIds.includes(x)));
  const related = [...chosen, ...similar].slice(0, 4);
  const bundle = bundles.filter((b) => p.bundleIds.includes(b.id)).map((b) => ({ ...b, items: b.productIds.map((id) => catalog.find((c) => c.id === id)) })).find((b) => b.items.length > 1 && b.items.every((i) => i?.inStock));
  const url = abs(href(locale, `/product/${slug}`));
  const prices = p.variants.map((v) => v.price);
  const common = { priceCurrency: "LKR", url, itemCondition: "https://schema.org/NewCondition", seller: { "@type": "Organization", name: settings.store.name } };
  const inStock = p.variants.some((v) => v.stock > 0);
  return (
    <>
      <Breadcrumbs locale={locale} trail={[...(parent ? [{ name: tx(parent.nameEn, parent.nameSi), path: `/category/${parent.slug}` }] : []), ...(cat ? [{ name: tx(cat.nameEn, cat.nameSi), path: `/category/${cat.slug}` }] : []), { name, path: `/product/${slug}` }]} />
      <ProductPanel p={p} packaging={tx(settings.checkout.packagingEn, settings.checkout.packagingSi)} />
      {bundle && (
        <section className="wrap mt-20">
          <div className="bg-blush p-6 sm:p-10">
            <h2 className="display text-3xl">{t("product.bundle", { n: bundle.percent })}</h2>
            <p className="mt-2 text-lg">{tx(bundle.nameEn, bundle.nameSi)}. <span className="text-muted">{tx(bundle.descEn, bundle.descSi)}</span></p>
            <div className="mt-6"><ProductGrid items={bundle.items.filter((x) => !!x)} /></div>
          </div>
        </section>
      )}
      <Reviews productId={p.id} avg={p.ratingAvg} count={p.ratingCount} reviews={reviews} />
      {related.length > 0 && <section className="wrap mt-20"><h2 className="display mb-8 text-3xl sm:text-4xl">{t("product.related")}</h2><ProductGrid items={related} />{cat && <Link href={href(locale, `/category/${cat.slug}`)} className="link mt-8 inline-block text-burgundy">{tx(cat.nameEn, cat.nameSi)}</Link>}</section>}
      <TrackView event="view_item" data={{ currency: "LKR", value: Math.min(...prices, Infinity) || 0, items: [{ item_id: p.id, item_name: p.nameEn, price: prices[0] ?? 0 }] }} />
      {prices.length > 0 && <JsonLd data={{
        "@context": "https://schema.org", "@type": "Product", name, description: stripHtml(tx(p.shortEn || p.descEn, p.shortSi || p.descSi)), sku: p.variants[0].sku, image: p.images.map((i) => abs(i.url)), brand: { "@type": "Brand", name: settings.store.name }, category: cat && tx(cat.nameEn, cat.nameSi),
        color: [...new Set(p.variants.map((v) => v.color).filter(Boolean))].join(", ") || undefined, size: [...new Set(p.variants.map((v) => v.size))].join(", "),
        offers: Math.min(...prices) === Math.max(...prices)
          ? { "@type": "Offer", ...common, price: prices[0], availability: `https://schema.org/${inStock ? "InStock" : "OutOfStock"}`, hasMerchantReturnPolicy: settings.checkout.returnDays > 0 ? { "@type": "MerchantReturnPolicy", applicableCountry: "LK", returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow", merchantReturnDays: settings.checkout.returnDays } : undefined }
          : { "@type": "AggregateOffer", ...common, lowPrice: Math.min(...prices), highPrice: Math.max(...prices), offerCount: prices.length, availability: `https://schema.org/${inStock ? "InStock" : "OutOfStock"}` },
        // Rating data is only included when real, approved reviews are shown on the page.
        ...(p.ratingCount > 0 ? {
          aggregateRating: { "@type": "AggregateRating", ratingValue: p.ratingAvg.toFixed(1), reviewCount: p.ratingCount },
          review: reviews.slice(0, 5).map((r) => ({ "@type": "Review", author: { "@type": "Person", name: r.name ?? t("review.anonName") }, datePublished: r.createdAt.slice(0, 10), reviewBody: r.body, reviewRating: { "@type": "Rating", ratingValue: r.rating, bestRating: 5 } })),
        } : {}),
      }} />}
    </>
  );
}
