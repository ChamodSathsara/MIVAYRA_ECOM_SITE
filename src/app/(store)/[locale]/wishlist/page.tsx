import type { Metadata } from "next";
import Link from "next/link";
import { WishlistGrid } from "@/components/store/wishlist";
import { getCatalog } from "@/server/data";
import { wishlistIds } from "@/server/visitor";
import { href } from "@/i18n";
import { buttonVariants } from "@/components/ui/button";
import { asLocale, type Search } from "@/server/page-utils";
import { getT } from "@/i18n/server";

export const dynamic = "force-dynamic";
type P = { params: Promise<{ locale: string }>; searchParams: Search };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const t = await getT(asLocale((await params).locale));
  return { title: t("wish.title"), robots: { index: false, follow: false } };
}
export default async function Page({ params }: P) {
  const locale = asLocale((await params).locale);
  const t = await getT(locale);
  const [ids, catalog] = await Promise.all([wishlistIds(), getCatalog()]);
  const items = ids.map((id) => catalog.find((p) => p.id === id)).filter((x) => !!x);
  return (
    <div className="wrap pt-10">
      <h1 className="display mb-10 text-4xl sm:text-6xl">{t("wish.title")}</h1>
      {items.length ? <WishlistGrid items={items} /> : <div className="py-12 text-center"><p className="display text-3xl">{t("wish.empty")}</p><p className="mt-3 text-muted">{t("wish.hint")}</p><Link href={href(locale, "/shop")} className={buttonVariants({ className: "mt-7" })}>{t("nav.shop")}</Link></div>}
    </div>
  );
}
