import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/store/json-ld";
import { FILTER_KEYS, ListPage } from "@/components/store/list-page";
import { getCatalog, getPageSeo } from "@/server/data";
import { asLocale, flat, type Search } from "@/server/page-utils";
import { pageMeta } from "@/server/seo";
import { getT } from "@/i18n/server";

type P = { params: Promise<{ locale: string }>; searchParams: Search };
export async function generateMetadata({ params, searchParams }: P): Promise<Metadata> {
  const locale = asLocale((await params).locale);
  const q = flat(await searchParams), t = await getT(locale);
  const filtered = FILTER_KEYS.some((k) => q[k]);
  const page = Number(q.page) > 1 && !filtered ? `?page=${Number(q.page)}` : "";
  return pageMeta({ locale, path: `/shop${page}`, title: q.q ? t("list.searchTitle", { q: q.q }) : t("nav.shop"), seo: filtered ? { noindex: true } : await getPageSeo("/shop") });
}
export default async function Shop({ params, searchParams }: P) {
  const locale = asLocale((await params).locale);
  const query = flat(await searchParams);
  const [items, t] = await Promise.all([getCatalog(), getT(locale)]);
  return (
    <>
      <Breadcrumbs locale={locale} trail={[{ name: t("nav.shop"), path: "/shop" }]} />
      <h1 className="wrap display mt-6 text-4xl sm:text-6xl">{query.q ? t("list.searchTitle", { q: query.q }) : t("nav.shop")}</h1>
      <ListPage scope={items} query={query} base="/shop" />
    </>
  );
}
