import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Img } from "@/components/image";
import { ProductGrid, Stars } from "@/components/store/bits";
import { HeroSlider } from "@/components/store/hero";
import { JsonLd } from "@/components/store/json-ld";
import { PostGrid } from "@/components/store/post-grid";
import { buttonVariants } from "@/components/ui/button";
import { getBanners, getCatalog, getCategories, getGiftOptions, getHomeSections, getPageSeo, getPosts, getReviews, getSettings } from "@/server/data";
import { asLocale } from "@/server/page-utils";
import { pageMeta, SITE_URL } from "@/server/seo";
import { href, pick } from "@/i18n";
import { getT } from "@/i18n/server";
import { cn } from "@/lib/utils";

export const revalidate = 300;
type P = { params: Promise<{ locale: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const locale = asLocale((await params).locale);
  const [{ store }, seo] = await Promise.all([getSettings(), getPageSeo("/")]);
  return pageMeta({ locale, path: "/", title: `${store.name}: ${store.taglineEn}`, fullTitle: true, seo });
}

export default async function Home({ params }: P) {
  const locale = asLocale((await params).locale);
  const [sections, hero, promos, catalog, cats, posts, reviews, giftOptions, t] = await Promise.all([getHomeSections(), getBanners("HERO"), getBanners("PROMO"), getCatalog(), getCategories(), getPosts(), getReviews(null, 6), getGiftOptions(), getT(locale)]);
  const boxImage = giftOptions.find((o) => o.kind === "BOX" && o.image)?.image;
  const tx = (en?: string | null, si?: string | null) => pick(locale, en, si);
  const to = (p: string) => href(locale, p);

  return (
    <>
      <HeroSlider slides={hero.map((b) => ({ id: b.id, title: tx(b.titleEn, b.titleSi), text: tx(b.textEn, b.textSi), cta: tx(b.ctaEn, b.ctaSi) || t("home.shopCollection"), href: to(b.href), image: b.image }))} />
      {sections.map((s) => {
        const title = tx(s.titleEn, s.titleSi), text = tx(s.textEn, s.textSi);
        const inCat = s.categoryId ? catalog.filter((p) => p.categoryIds.includes(s.categoryId!)) : catalog;
        const cat = cats.find((c) => c.id === s.categoryId);
        const products = (list: typeof catalog, link: string) => list.length > 0 && (
          <section key={s.id} className="wrap mt-24">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
              <div><h2 className="display text-4xl sm:text-5xl">{title}</h2>{text && <p className="mt-3 max-w-xl text-muted">{text}</p>}</div>
              <Link href={to(link)} className="link text-burgundy">{t("home.viewAll")}</Link>
            </div>
            <ProductGrid items={list.slice(0, s.limit)} />
          </section>
        );
        const catPath = cat ? `/category/${cat.slug}` : "/shop";
        switch (s.type) {
          case "CATEGORIES": {
            const list = cats.filter((c) => c.featured && !c.parentId).slice(0, s.limit);
            return (
              <section key={s.id} className="wrap mt-20 sm:mt-28">
                <h2 className="display text-center text-4xl sm:text-5xl">{title}</h2>
                {text && <p className="mx-auto mt-3 max-w-xl text-center text-muted">{text}</p>}
                {/* Arched portrait cards: the whole picture shows, and the name and "Shop now" make it plain that each card is a link. */}
                <ul className="mt-12 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 lg:grid-cols-4 lg:gap-y-14">
                  {list.map((c) => (
                    <li key={c.id}>
                      <Link href={to(`/category/${c.slug}`)} className="group block text-center">
                        <span className="relative block aspect-[4/5] overflow-hidden rounded-t-full bg-blush ring-1 ring-gold-deep/25 transition-shadow duration-500 group-hover:shadow-[0_18px_40px_-18px_rgb(82_14_39/0.45)]">
                          {c.image && <Img src={c.image} alt={c.imageAlt ?? ""} fill sizes="(min-width:1024px) 22vw, 46vw" className="object-cover transition-transform duration-700 ease-(--ease-ribbon) group-hover:scale-105" />}
                        </span>
                        <span className="mt-4 block font-display text-xl leading-tight group-hover:text-burgundy sm:text-2xl">{tx(c.nameEn, c.nameSi)}</span>
                        <span className="mt-1.5 inline-flex items-center gap-1.5 text-sm uppercase tracking-[0.14em] text-burgundy">
                          {t("home.shopNow")}<ArrowRight aria-hidden className="size-3.5 transition-transform duration-300 group-hover:translate-x-1" />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            );
          }
          case "NEW_ARRIVALS": return products(inCat, `${catPath}?sort=new`);
          case "BEST_SELLERS": return products([...inCat].filter((p) => p.inStock).sort((a, b) => Number(b.bestSeller) - Number(a.bestSeller) || b.soldCount - a.soldCount), `${catPath}?sort=popular`);
          case "FEATURED": return products([...inCat].sort((a, b) => Number(b.featured) - Number(a.featured)), catPath);
          case "ON_OFFER": return products(inCat.filter((p) => p.off > 0).sort((a, b) => b.off - a.off), `${catPath}?sale=1`);
          case "PROMO_BANNERS": return promos.length > 0 && (
            <section key={s.id} aria-label={title || undefined} className="wrap mt-24">
              <div className={cn("grid gap-5", promos.length > 1 && "md:grid-cols-2")}>
                {promos.slice(0, s.limit).map((b) => (
                  <Link key={b.id} href={to(b.href)} className="on-dark group relative isolate flex min-h-80 flex-col justify-end overflow-hidden p-7 text-ivory sm:min-h-96 sm:p-10">
                    <Img src={b.image} alt={b.imageAlt ?? ""} fill sizes={promos.length > 1 ? "(min-width:768px) 48vw, 94vw" : "94vw"} className="-z-20 object-cover transition-transform duration-1000 ease-(--ease-ribbon) group-hover:scale-105" />
                    <span className="absolute inset-0 -z-10 bg-gradient-to-t from-wine/95 via-wine/65 to-wine/15" />
                    <h3 className="display text-3xl text-gold sm:text-4xl">{tx(b.titleEn, b.titleSi)}</h3>
                    <p className="mt-2 max-w-md">{tx(b.textEn, b.textSi)}</p>
                    <span className="link mt-4 self-start text-gold">{tx(b.ctaEn, b.ctaSi) || t("home.shopCollection")}</span>
                  </Link>
                ))}
              </div>
            </section>
          );
          case "GIFT_BUILDER": return (
            <section key={s.id} className="on-dark mt-24 bg-burgundy text-ivory">
              <div className="wrap grid items-center gap-10 py-16 md:grid-cols-[1.1fr_1fr] md:py-24">
                <div>
                  <h2 className="display text-4xl text-gold sm:text-6xl">{title}</h2>
                  <p className="mt-5 max-w-lg text-lg">{text}</p>
                  <div className="mt-8 flex flex-wrap gap-3">
                    <Link href={to("/gift-box")} className={buttonVariants({ variant: "gold", size: "lg" })}>{t("home.buildBox")}</Link>
                    <Link href={to("/gift-finder")} className={buttonVariants({ variant: "outline-gold", size: "lg" })}>{t("home.findGift")}</Link>
                  </div>
                </div>
                {/* A gold frame set a little behind and to the side of the picture, like a gift card tucked under a box. */}
                {boxImage && (
                  <div className="relative mx-auto w-full max-w-md pr-4 pb-4 sm:pr-5 sm:pb-5">
                    <span aria-hidden className="absolute inset-0 top-4 left-4 border border-gold/70 sm:top-5 sm:left-5" />
                    <div className="relative aspect-[5/4] overflow-hidden border-[6px] border-ivory/95 bg-blush shadow-[0_24px_50px_-20px_rgb(0_0_0/0.55)]">
                      <Img src={boxImage} alt="" fill sizes="(min-width:768px) 36vw, 90vw" className="object-cover object-[50%_40%]" />
                    </div>
                  </div>
                )}
              </div>
            </section>
          );
          case "TEXT": return (
            <section key={s.id} className="wrap mt-24 text-center">
              <h2 className="display mx-auto max-w-3xl text-3xl sm:text-5xl">{title}</h2>
              <p className="mx-auto mt-5 max-w-2xl text-lg text-muted">{text}</p>
            </section>
          );
          case "REVIEWS": return reviews.length > 0 && (
            <section key={s.id} className="wrap mt-24">
              <h2 className="display text-4xl sm:text-5xl">{title}</h2>
              <ul className="mt-8 grid gap-x-10 gap-y-8 md:grid-cols-3">
                {reviews.slice(0, 3).map((r) => (
                  <li key={r.id} className="border-t border-gold-deep/50 pt-5">
                    <Stars value={r.rating} />
                    <blockquote className="mt-3 line-clamp-5 font-display text-xl leading-snug">{r.body}</blockquote>
                    <p className="mt-4 text-muted">{r.name ?? t("review.anonName")}, <Link href={to(`/product/${r.product.slug}`)} className="link">{tx(r.product.nameEn, r.product.nameSi)}</Link></p>
                  </li>
                ))}
              </ul>
            </section>
          );
          case "BLOG": return posts.length > 0 && (
            <section key={s.id} className="wrap mt-24">
              <div className="mb-8 flex items-end justify-between"><h2 className="display text-4xl sm:text-5xl">{title}</h2><Link href={to("/blog")} className="link text-burgundy">{t("home.viewAll")}</Link></div>
              <PostGrid posts={posts.slice(0, 3)} locale={locale} />
            </section>
          );
          default: return null;
        }
      })}
      <JsonLd data={{ "@context": "https://schema.org", "@type": "WebSite", url: SITE_URL, name: "MIVAYRA", inLanguage: ["en-LK", "si-LK"], publisher: { "@id": `${SITE_URL}/#org` }, potentialAction: { "@type": "SearchAction", target: `${SITE_URL}/shop?q={search_term_string}`, "query-input": "required name=search_term_string" } }} />
    </>
  );
}
