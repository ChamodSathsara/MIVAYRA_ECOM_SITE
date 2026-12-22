import "../../globals.css";
import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { fontVars } from "@/app/fonts";
import { Shell } from "@/components/store/shell";
import { isLocale, LOCALES } from "@/i18n";
import { getSettings } from "@/server/data";
import { SITE_URL } from "@/server/seo";

export const revalidate = 300;
export const generateStaticParams = () => LOCALES.map((locale) => ({ locale }));
export const viewport: Viewport = { themeColor: "#520E27", width: "device-width", initialScale: 1 };
export async function generateMetadata(): Promise<Metadata> {
  const { seo, store } = await getSettings();
  return { metadataBase: new URL(SITE_URL), applicationName: store.name, verification: seo.googleVerification ? { google: seo.googleVerification } : undefined, formatDetection: { telephone: false } };
}
export default async function StoreLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <html lang={locale} className={fontVars}><body><Shell locale={locale}>{children}</Shell></body></html>;
}
