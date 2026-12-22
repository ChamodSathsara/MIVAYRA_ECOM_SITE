import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/store/json-ld";
import { getPageSeo } from "@/server/data";
import { asLocale } from "@/server/page-utils";
import { pageMeta } from "@/server/seo";
import { pick } from "@/i18n";
import { getT } from "@/i18n/server";
import { SizeGuidePage } from "@/components/store/size-finder";
import { getSizeGuides } from "@/server/data";

export const revalidate = 300;
type P = { params: Promise<{ locale: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const locale = asLocale((await params).locale), t = await getT(locale);
  return pageMeta({ locale, path: "/size-guide", title: t("size.title"), description: t("size.intro"), seo: await getPageSeo("/size-guide") });
}
export default async function Page({ params }: P) {
  const locale = asLocale((await params).locale), t = await getT(locale);
  const guides = await getSizeGuides();
  return (
    <>
      <Breadcrumbs locale={locale} trail={[{ name: t("size.title"), path: "/size-guide" }]} />
      <div className="wrap mt-6">
        <h1 className="display text-4xl sm:text-6xl">{t("size.title")}</h1>
        <p className="mt-4 max-w-2xl text-lg text-muted">{t("size.intro")}</p>
        <SizeGuidePage guides={guides.map((g) => ({ id: g.id, name: g.name, note: pick(locale, g.noteEn, g.noteSi), rows: g.rows }))} />
      </div>
    </>
  );
}
