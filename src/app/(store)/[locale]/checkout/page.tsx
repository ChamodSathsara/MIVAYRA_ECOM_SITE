import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CheckoutForm } from "@/components/store/checkout";
import { TrackView } from "@/components/store/analytics";
import { getCart } from "@/server/actions/store";
import { currentUser } from "@/server/auth";
import { getSettings, getZones } from "@/server/data";
import { db } from "@/server/db";
import { payhereReady } from "@/lib/payhere";
import { href, pick } from "@/i18n";
import { asLocale, type Search } from "@/server/page-utils";
import { getT } from "@/i18n/server";

export const dynamic = "force-dynamic";
type P = { params: Promise<{ locale: string }>; searchParams: Search };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const t = await getT(asLocale((await params).locale));
  return { title: t("checkout.title"), robots: { index: false, follow: false } };
}
export default async function Page({ params }: P) {
  const locale = asLocale((await params).locale);
  const t = await getT(locale);
  const user = await currentUser();
  // Orders are placed from an account; the bag opens a sign-in box first, and this catches direct visits.
  if (!user) redirect(`${href(locale, "/account/login")}?next=${encodeURIComponent(href(locale, "/checkout"))}`);
  const [{ checkout: c }, zones, saved] = await Promise.all([getSettings(), getZones(), user ? db.address.findMany({ where: { userId: user.id }, orderBy: { isDefault: "desc" } }) : []]);
  const cart = await getCart(saved[0]?.district);
  if (!cart.lines.length || cart.problems) redirect(href(locale, "/cart"));
  const methods = [c.codEnabled && "COD", c.bankEnabled && c.bankDetails.trim() && "BANK_TRANSFER", c.payhereEnabled && payhereReady() && "PAYHERE"].filter((x) => !!x) as ("COD" | "BANK_TRANSFER" | "PAYHERE")[];
  return (
    <div className="wrap pt-10">
      <h1 className="display text-4xl sm:text-6xl">{t("checkout.title")}</h1>
      <CheckoutForm initial={cart} saved={saved} me={user && { name: user.name, email: user.email, phone: user.phone ?? "" }} zones={zones.map((z) => ({ districts: z.districts, eta: pick(locale, z.etaEn, z.etaSi), cod: z.codAvailable }))} methods={methods} codMax={c.codMax} packaging={pick(locale, c.packagingEn, c.packagingSi)} bankDetails={c.bankDetails} />
      <TrackView event="begin_checkout" data={{ currency: "LKR", value: cart.totals.total, items: cart.lines.map((l) => ({ item_id: l.productId, item_name: l.nameEn, price: l.unit, quantity: l.qty })) }} />
    </div>
  );
}
