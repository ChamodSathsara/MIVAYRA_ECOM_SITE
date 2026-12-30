import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs, JsonLd } from "@/components/store/json-ld";
import { FILTER_KEYS, ListPage } from "@/components/store/list-page";
import { filterCatalog } from "@/lib/search";
import { getCatalog, getCategories } from "@/server/data";
import { asLocale, flat, redirectOr404, type Search } from "@/server/page-utils";
import { abs, pageMeta } from "@/server/seo";
import { href, pick } from "@/i18n";

type P = { params: Promise<{ locale: string; slug: string }>; searchParams: Search };
const find = async (slug: string) => (await getCategories()).find((c) => c.slug === slug);
export async function generateMetadata({ params, searchParams }: P): Promise<Metadata> {
  const { locale: l, slug } = await params, locale = asLocale(l);
  const c = await find(slug);
  if (!c) return redirectOr404(locale, `/category/${slug}`);
  const q = flat(await searchParams);
  const filtered = FILTER_KEYS.some((k) => q[k]);
  const page = Number(q.page) > 1 && !filtered ? `?page=${Number(q.page)}` : "";
  // An empty category is a thin page for search engines: keep it out of results until it has products.
  const empty = !(await getCatalog()).some((p) => p.categoryIds.includes(c.id));
  return pageMeta({ locale, path: `/category/${slug}${page}`, title: pick(locale, c.nameEn, c.nameSi), description: pick(locale, c.descEn, c.descSi), seo: { ...c.seo, noindex: filtered || empty || c.seo.noindex }, image: c.image, hasSi: !!c.nameSi });
}
export default async function CategoryPage({ params, searchParams }: P) {
  const { locale: l, slug } = await params, locale = asLocale(l);
  const query = flat(await searchParams);
  const [cats, catalog] = await Promise.all([getCategories(), getCatalog()]);
  const c = cats.find((x) => x.slug === slug);
  if (!c) return redirectOr404(locale, `/category/${slug}`);
  const scope = catalog.filter((p) => p.categoryIds.includes(c.id));
  const kids = cats.filter((x) => x.parentId === c.id);
  const parent = cats.find((x) => x.id === c.parentId);
  const name = pick(locale, c.nameEn, c.nameSi);
  const shown = filterCatalog(scope, query).items;
  return (
    <>
      <Breadcrumbs locale={locale} trail={[...(parent ? [{ name: pick(locale, parent.nameEn, parent.nameSi), path: `/category/${parent.slug}` }] : []), { name, path: `/category/${slug}` }]} />
      <div className="wrap mt-6">
        <h1 className="display text-4xl sm:text-6xl">{name}</h1>
        <p className="mt-4 max-w-2xl text-lg text-muted">{pick(locale, c.descEn, c.descSi)}</p>
        {kids.length > 0 && <ul className="mt-6 flex flex-wrap gap-2">{kids.map((k) => <li key={k.id}><Link href={href(locale, `/category/${k.slug}`)} className="inline-flex min-h-10 items-center border border-burgundy px-4 text-burgundy hover:bg-burgundy hover:text-gold">{pick(locale, k.nameEn, k.nameSi)}</Link></li>)}</ul>}
      </div>
      <ListPage scope={scope} query={query} base={`/category/${slug}`} />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "ItemList", name, itemListElement: shown.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: abs(href(locale, `/product/${p.slug}`)) })) }} />
    </>
  );
}
