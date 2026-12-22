import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/store/json-ld";
import { getPageSeo } from "@/server/data";
import { asLocale } from "@/server/page-utils";
import { pageMeta } from "@/server/seo";
import { pick } from "@/i18n";
import { getT } from "@/i18n/server";
import { GiftBuilder } from "@/components/store/gift-builder";
import { getCatalog, getGiftOptions } from "@/server/data";

export const revalidate = 300;
type P = { params: Promise<{ locale: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const locale = asLocale((await params).locale), t = await getT(locale);
  return pageMeta({ locale, path: "/gift-box", title: t("gift.title"), description: t("gift.intro"), seo: await getPageSeo("/gift-box") });
}
export default async function Page({ params }: P) {
  const locale = asLocale((await params).locale), t = await getT(locale);
  const [options, catalog] = await Promise.all([getGiftOptions(), getCatalog()]);
  return (
    <>
      <Breadcrumbs locale={locale} trail={[{ name: t("gift.title"), path: "/gift-box" }]} />
      <div className="wrap mt-6">
        <h1 className="display text-4xl sm:text-6xl">{t("gift.title")}</h1>
        <p className="mt-4 max-w-2xl text-lg text-muted">{t("gift.intro")}</p>
        <GiftBuilder options={options.map((o) => ({ id: o.id, kind: o.kind, name: pick(locale, o.nameEn, o.nameSi), desc: pick(locale, o.descEn, o.descSi), price: o.price, image: o.image, colorHex: o.colorHex, maxItems: o.maxItems }))} products={catalog.filter((p) => p.giftBoxOk && p.inStock)} />
      </div>
    </>
  );
}
