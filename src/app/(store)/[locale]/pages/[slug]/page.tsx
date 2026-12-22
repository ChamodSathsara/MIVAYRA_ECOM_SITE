import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/store/json-ld";
import { getPage, getPages } from "@/server/data";
import { asLocale, redirectOr404 } from "@/server/page-utils";
import { pageMeta } from "@/server/seo";
import { pick } from "@/i18n";

export const revalidate = 300;
export const generateStaticParams = async () => (await getPages().catch(() => [])).map((p) => ({ slug: p.slug }));
type P = { params: Promise<{ locale: string; slug: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale: l, slug } = await params, locale = asLocale(l);
  const p = await getPage(slug);
  if (!p) return redirectOr404(locale, `/pages/${slug}`);
  return pageMeta({ locale, path: `/pages/${slug}`, title: pick(locale, p.titleEn, p.titleSi), description: pick(locale, p.contentEn, p.contentSi), seo: p.seo, hasSi: !!(p.titleSi && p.contentSi) });
}
export default async function ContentPage({ params }: P) {
  const { locale: l, slug } = await params, locale = asLocale(l);
  const p = await getPage(slug);
  if (!p) return redirectOr404(locale, `/pages/${slug}`);
  const title = pick(locale, p.titleEn, p.titleSi);
  return (
    <>
      <Breadcrumbs locale={locale} trail={[{ name: title, path: `/pages/${slug}` }]} />
      <article className="wrap mt-6"><h1 className="display text-4xl sm:text-6xl">{title}</h1><div className="prose-m mt-8 text-lg" dangerouslySetInnerHTML={{ __html: pick(locale, p.contentEn, p.contentSi) }} /></article>
    </>
  );
}
