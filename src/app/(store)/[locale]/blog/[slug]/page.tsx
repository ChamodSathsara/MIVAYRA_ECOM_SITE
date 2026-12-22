import type { Metadata } from "next";
import Link from "next/link";
import { Img } from "@/components/image";
import { ProductGrid } from "@/components/store/bits";
import { Breadcrumbs, JsonLd } from "@/components/store/json-ld";
import { PostGrid } from "@/components/store/post-grid";
import { getCatalog, getPost, getPosts, getSettings } from "@/server/data";
import { asLocale, redirectOr404 } from "@/server/page-utils";
import { abs, pageMeta, SITE_URL } from "@/server/seo";
import { href, pick } from "@/i18n";
import { getT } from "@/i18n/server";
import { formatDate } from "@/lib/utils";

export const revalidate = 300;
export const generateStaticParams = async () => (await getPosts().catch(() => [])).slice(0, 100).map((p) => ({ slug: p.slug }));
type P = { params: Promise<{ locale: string; slug: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale: l, slug } = await params, locale = asLocale(l);
  const p = await getPost(slug);
  if (!p) return redirectOr404(locale, `/blog/${slug}`);
  return pageMeta({ locale, path: `/blog/${slug}`, title: pick(locale, p.titleEn, p.titleSi), description: pick(locale, p.excerptEn, p.excerptSi) || pick(locale, p.contentEn, p.contentSi), seo: p.seo, image: p.cover, hasSi: !!(p.titleSi && p.contentSi), type: "article", publishedTime: p.publishAt });
}
export default async function Post({ params }: P) {
  const { locale: l, slug } = await params, locale = asLocale(l);
  const p = await getPost(slug);
  if (!p) return redirectOr404(locale, `/blog/${slug}`);
  const [catalog, posts, settings, t] = [await getCatalog(), await getPosts(), await getSettings(), await getT(locale)];
  const title = pick(locale, p.titleEn, p.titleSi);
  const products = p.productIds.map((id) => catalog.find((c) => c.id === id)).filter((x) => !!x);
  const more = posts.filter((x) => x.id !== p.id).sort((a, b) => Number(b.category?.slug === p.category?.slug) - Number(a.category?.slug === p.category?.slug)).slice(0, 3);
  const url = abs(href(locale, `/blog/${slug}`));
  return (
    <>
      <Breadcrumbs locale={locale} trail={[{ name: t("blog.title"), path: "/blog" }, { name: title, path: `/blog/${slug}` }]} />
      <article className="wrap mt-8">
        <header className="mx-auto max-w-3xl"><h1 className="display text-4xl sm:text-6xl">{title}</h1><p className="mt-5 text-muted">{t("blog.by", { name: p.author })}, <time dateTime={p.publishAt}>{formatDate(p.publishAt, locale)}</time></p></header>
        {p.cover && <div className="relative mx-auto mt-9 aspect-[16/9] max-w-5xl bg-blush"><Img src={p.cover} alt={p.coverAlt ?? ""} fill preload fetchPriority="high" sizes="(min-width:1100px) 1024px, 94vw" className="object-cover" /></div>}
        <div className="prose-m mx-auto mt-10 text-lg" dangerouslySetInnerHTML={{ __html: pick(locale, p.contentEn, p.contentSi) }} />
        {p.tags.length > 0 && <ul className="mx-auto mt-10 flex max-w-2xl flex-wrap gap-4">{p.tags.map((x) => <li key={x}><Link rel="nofollow" href={href(locale, `/blog?tag=${encodeURIComponent(x)}`)} className="link text-burgundy">{x}</Link></li>)}</ul>}
      </article>
      {products.length > 0 && <section className="wrap mt-20"><h2 className="display mb-8 text-3xl">{t("blog.related")}</h2><ProductGrid items={products} /></section>}
      {more.length > 0 && <section className="wrap mt-20"><h2 className="display mb-8 text-3xl">{t("blog.more")}</h2><PostGrid posts={more} locale={locale} /></section>}
      <JsonLd data={{ "@context": "https://schema.org", "@type": "BlogPosting", headline: title, description: pick(locale, p.excerptEn, p.excerptSi) || undefined, image: p.cover ? abs(p.cover) : undefined, datePublished: p.publishAt, dateModified: p.updatedAt, inLanguage: locale, mainEntityOfPage: url, author: { "@type": "Organization", name: p.author, url: SITE_URL }, publisher: { "@type": "Organization", "@id": `${SITE_URL}/#org`, name: settings.store.name }, keywords: p.tags.join(", ") || undefined }} />
    </>
  );
}
