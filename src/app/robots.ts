import type { MetadataRoute } from "next";
import { getSettings } from "@/server/data";
import { SITE_URL } from "@/server/seo";

export const revalidate = 300;
export default async function robots(): Promise<MetadataRoute.Robots> {
  const { seo } = await getSettings();
  if (!seo.indexable) return { rules: { userAgent: "*", disallow: "/" } };
  // Cart, checkout, account and order pages carry a noindex tag instead of being blocked here:
  // a crawler has to be able to open a page to see that tag.
  return { rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api/"] }, sitemap: `${SITE_URL}/sitemap.xml` };
}
