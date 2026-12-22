import { abs } from "@/server/seo";
import { href, type Locale } from "@/i18n";
import Link from "next/link";
import { getT } from "@/i18n/server";

/** `<` is escaped so that text from the database can never close the script tag. */
export const JsonLd = ({ data }: { data: object }) => <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;

export async function Breadcrumbs({ locale, trail }: { locale: Locale; trail: { name: string; path: string }[] }) {
  const t = await getT(locale);
  const all = [{ name: t("nav.home"), path: "/" }, ...trail];
  return (
    <>
      <nav aria-label="Breadcrumb" className="wrap pt-5 text-[0.95rem] text-muted">
        <ol className="flex flex-wrap gap-x-2">
          {all.map((c, i) => <li key={c.path} className="flex gap-2">{i > 0 && <span aria-hidden>/</span>}{i === all.length - 1 ? <span aria-current="page">{c.name}</span> : <Link href={href(locale, c.path)} className="hover:text-burgundy hover:underline">{c.name}</Link>}</li>)}
        </ol>
      </nav>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: all.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: abs(href(locale, c.path)) })) }} />
    </>
  );
}
