import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/store/account";
import { currentUser, googleEnabled } from "@/server/auth";
import { href } from "@/i18n";
import { asLocale, type Search } from "@/server/page-utils";
import { getT } from "@/i18n/server";

export const dynamic = "force-dynamic";
type P = { params: Promise<{ locale: string }>; searchParams: Search };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const t = await getT(asLocale((await params).locale));
  return { title: t("account.login"), robots: { index: false, follow: false } };
}
export default async function Page({ params, searchParams }: P) {
  const locale = asLocale((await params).locale);
  const t = await getT(locale);
  const next = String((await searchParams).next ?? "");
  if (await currentUser()) redirect(/^\/(?!\/|\\)/.test(next) ? next : href(locale, "/account"));
  return <div className="wrap max-w-lg py-12"><h1 className="display mb-8 text-4xl">{t("account.login")}</h1><LoginForm google={googleEnabled} error={String((await searchParams).error ?? "") || undefined} /></div>;
}
