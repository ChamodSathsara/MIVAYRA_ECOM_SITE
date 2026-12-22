import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/store/json-ld";
import { getPageSeo } from "@/server/data";
import { asLocale } from "@/server/page-utils";
import { pageMeta } from "@/server/seo";
import { getT } from "@/i18n/server";
import { GiftFinder } from "@/components/store/gift-finder";
import type { GiftAnswer } from "@/lib/gift-finder";
import { getCatalog, getGiftQuestions } from "@/server/data";

export const revalidate = 300;
type P = { params: Promise<{ locale: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const locale = asLocale((await params).locale), t = await getT(locale);
  return pageMeta({ locale, path: "/gift-finder", title: t("finder.title"), description: t("finder.intro"), seo: await getPageSeo("/gift-finder") });
}
export default async function Page({ params }: P) {
  const locale = asLocale((await params).locale), t = await getT(locale);
  const [questions, catalog] = await Promise.all([getGiftQuestions(), getCatalog()]);
  return (
    <>
      <Breadcrumbs locale={locale} trail={[{ name: t("finder.title"), path: "/gift-finder" }]} />
      <div className="wrap mt-6">
        <h1 className="display text-4xl sm:text-6xl">{t("finder.title")}</h1>
        <p className="mt-4 max-w-2xl text-lg text-muted">{t("finder.intro")}</p>
        <GiftFinder questions={questions.map((q) => ({ id: q.id, textEn: q.textEn, textSi: q.textSi, options: q.options as GiftAnswer[] }))} products={catalog} />
      </div>
    </>
  );
}
