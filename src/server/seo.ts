import "server-only";
import type { Metadata } from "next";
import { getSettings } from "./data";
import { href, pick, type Locale } from "@/i18n";
import type { SeoData } from "@/lib/seo-score";
import { stripHtml } from "@/lib/utils";

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")).replace(/\/$/, "");
export const abs = (path: string) => (/^https?:/.test(path) ? path : SITE_URL + (path === "/" ? "" : path));
const trim = (s: string, n: number) => (s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, "") + "…");

/**
 * Builds the metadata for any public page. When a page has no Sinhala content its /si address points
 * its canonical at the English page and is left out of hreflang, which avoids duplicate content.
 */
export async function pageMeta(o: { locale: Locale; path: string; title: string; description?: string | null; seo?: SeoData; image?: string | null; hasSi?: boolean; type?: "website" | "article"; noindex?: boolean; publishedTime?: string; fullTitle?: boolean }): Promise<Metadata> {
  const { seo: site, store } = await getSettings();
  const { locale, path, seo = {}, hasSi = true } = o;
  const custom = pick(locale, seo.titleEn, seo.titleSi);
  const title = custom || (o.fullTitle ? o.title : o.title + site.titleSuffix);
  const description = trim(pick(locale, seo.descEn, seo.descSi) || stripHtml(o.description ?? ""), 160) || undefined;
  const own = abs(href(locale === "si" && !hasSi ? "en" : locale, path));
  const canonical = seo.canonical ? abs(seo.canonical) : own;
  const image = abs(seo.ogImage || o.image || site.ogImage || "/seed/og-default.jpg");
  const index = site.indexable && !o.noindex && !seo.noindex;
  return {
    metadataBase: new URL(SITE_URL),
    title: { absolute: title },
    description,
    keywords: seo.keywords || undefined,
    alternates: { canonical, languages: seo.canonical ? undefined : { en: abs(path), ...(hasSi ? { si: abs(href("si", path)) } : {}), "x-default": abs(path) } },
    robots: index ? { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } } : { index: false, follow: !o.noindex },
    openGraph: { title, description, url: canonical, siteName: store.name, locale: locale === "si" ? "si_LK" : "en_LK", type: o.type ?? "website", images: [{ url: image }], ...(o.publishedTime ? { publishedTime: o.publishedTime } : {}) } as Metadata["openGraph"],
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}
