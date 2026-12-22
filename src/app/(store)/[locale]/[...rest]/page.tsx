import { asLocale, redirectOr404 } from "@/server/page-utils";
export const revalidate = 300;
export const generateStaticParams = () => [];
export default async function CatchAll({ params }: { params: Promise<{ locale: string; rest: string[] }> }) {
  const { locale, rest } = await params;
  return redirectOr404(asLocale(locale), `/${rest.map(decodeURIComponent).join("/")}`);
}
