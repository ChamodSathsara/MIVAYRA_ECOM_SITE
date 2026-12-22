import type { Metadata } from "next";
import { CartPage } from "@/components/store/cart";
import { getCart } from "@/server/actions/store";
import { asLocale, type Search } from "@/server/page-utils";
import { getT } from "@/i18n/server";

export const dynamic = "force-dynamic";
type P = { params: Promise<{ locale: string }>; searchParams: Search };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const t = await getT(asLocale((await params).locale));
  return { title: t("cart.title"), robots: { index: false, follow: false } };
}
export default async function Page({ params }: P) {
  const locale = asLocale((await params).locale);
  const t = await getT(locale);
  return <div className="wrap pt-10"><h1 className="display text-4xl sm:text-6xl">{t("cart.title")}</h1><CartPage cart={await getCart()} /></div>;
}
