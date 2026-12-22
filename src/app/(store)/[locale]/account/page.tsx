import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Addresses, LogoutButton, ProfileForms } from "@/components/store/account";
import { Badge } from "@/components/ui/badge";
import { currentUser } from "@/server/auth";
import { getSettings } from "@/server/data";
import { db } from "@/server/db";
import { href } from "@/i18n";
import { formatDate, money } from "@/lib/utils";
import { asLocale, type Search } from "@/server/page-utils";
import { getT } from "@/i18n/server";

export const dynamic = "force-dynamic";
type P = { params: Promise<{ locale: string }>; searchParams: Search };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const t = await getT(asLocale((await params).locale));
  return { title: t("account.title"), robots: { index: false, follow: false } };
}
export default async function Page({ params }: P) {
  const locale = asLocale((await params).locale);
  const t = await getT(locale);
  const user = await currentUser();
  if (!user) redirect(href(locale, "/account/login"));
  const [orders, addresses, s] = await Promise.all([db.order.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 50 }), db.address.findMany({ where: { userId: user.id }, orderBy: { isDefault: "desc" } }), getSettings()]);
  const h = "display mb-6 text-3xl";
  return (
    <div className="wrap grid gap-16 pt-10">
      <div className="flex flex-wrap items-end justify-between gap-4"><div><h1 className="display text-4xl sm:text-6xl">{t("account.title")}</h1><p className="mt-2 text-muted">{user.email}</p></div><LogoutButton /></div>
      <section><h2 className={h}>{t("account.orders")}</h2>
        {!orders.length && <p className="text-muted">{t("account.noOrders")} <Link className="link" href={href(locale, "/shop")}>{t("nav.shop")}</Link></p>}
        <ul className="border-t">{orders.map((o) => <li key={o.id}><Link href={href(locale, `/order/${o.token}`)} className="grid grid-cols-2 items-center gap-2 border-b py-4 hover:bg-blush sm:grid-cols-4 sm:px-3"><span className="font-medium">{s.checkout.orderPrefix}{1000 + o.seq}</span><span className="text-right text-muted sm:text-left">{formatDate(o.createdAt, locale)}</span><span><Badge>{t(`status.${o.status}`)}</Badge></span><span className="text-right">{money(o.total)}</span></Link></li>)}</ul>
      </section>
      <section><h2 className={h}>{t("account.addresses")}</h2><Addresses list={addresses} /></section>
      <section><h2 className={h}>{t("account.profile")}</h2><ProfileForms name={user.name} phone={user.phone ?? ""} hasPassword={!!user.passwordHash} /></section>
    </div>
  );
}
