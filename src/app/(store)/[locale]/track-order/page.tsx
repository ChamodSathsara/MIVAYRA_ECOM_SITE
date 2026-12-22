import type { Metadata } from "next";
import { TrackForm } from "@/components/store/account";
import { asLocale, type Search } from "@/server/page-utils";
import { getT } from "@/i18n/server";

export const dynamic = "force-dynamic";
type P = { params: Promise<{ locale: string }>; searchParams: Search };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const t = await getT(asLocale((await params).locale));
  return { title: t("track.title"), robots: { index: false, follow: false } };
}
export default async function Page({ params }: P) {
  const locale = asLocale((await params).locale);
  const t = await getT(locale);
  return <div className="wrap max-w-lg py-12"><h1 className="display text-4xl">{t("track.title")}</h1><p className="mb-8 mt-3 text-muted">{t("track.text")}</p><TrackForm /></div>;
}
