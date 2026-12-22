import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/store/json-ld";
import { PostGrid } from "@/components/store/post-grid";
import { getPageSeo, getPosts } from "@/server/data";
import { asLocale, flat, type Search } from "@/server/page-utils";
import { pageMeta } from "@/server/seo";
import { href, pick } from "@/i18n";
import { getT } from "@/i18n/server";
import { cn } from "@/lib/utils";

type P = { params: Promise<{ locale: string }>; searchParams: Search };
export async function generateMetadata({ params, searchParams }: P): Promise<Metadata> {
  const locale = asLocale((await params).locale), t = await getT(locale), q = flat(await searchParams);
  return pageMeta({ locale, path: "/blog", title: t("blog.title"), seo: q.topic || q.tag ? { noindex: true } : await getPageSeo("/blog") });
}
export default async function Blog({ params, searchParams }: P) {
  const locale = asLocale((await params).locale);
  const [posts, t, q] = [await getPosts(), await getT(locale), flat(await searchParams)];
  const topics = [...new Map(posts.filter((p) => p.category).map((p) => [p.category!.slug, p.category!])).values()];
  const list = posts.filter((p) => (!q.topic || p.category?.slug === q.topic) && (!q.tag || p.tags.includes(q.tag)));
  const chip = (on: boolean) => cn("inline-flex min-h-10 items-center border border-burgundy px-4 text-burgundy hover:bg-burgundy hover:text-gold", on && "bg-burgundy text-gold");
  return (
    <>
      <Breadcrumbs locale={locale} trail={[{ name: t("blog.title"), path: "/blog" }]} />
      <div className="wrap mt-6">
        <h1 className="display text-4xl sm:text-6xl">{t("blog.title")}</h1>
        {topics.length > 0 && <ul className="mt-6 flex flex-wrap gap-2"><li><Link className={chip(!q.topic && !q.tag)} href={href(locale, "/blog")}>{t("blog.all")}</Link></li>{topics.map((c) => <li key={c.slug}><Link rel="nofollow" className={chip(q.topic === c.slug)} href={href(locale, `/blog?topic=${c.slug}`)}>{pick(locale, c.nameEn, c.nameSi)}</Link></li>)}{q.tag && <li><span className={chip(true)}>{q.tag}</span></li>}</ul>}
        <div className="mt-10">{list.length ? <PostGrid posts={list} locale={locale} /> : <p className="py-10 text-muted">{t("blog.empty")}</p>}</div>
      </div>
    </>
  );
}
