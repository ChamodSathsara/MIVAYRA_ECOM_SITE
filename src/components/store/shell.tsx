import Link from "next/link";
import { getNav, getSettings } from "@/server/data";
import { href, pick, type Locale } from "@/i18n";
import { getMessages, getT } from "@/i18n/server";
import { Header } from "./header";
import { StoreProvider } from "./provider";
import { Analytics } from "./analytics";
import { Emblem, LoopShapes } from "./emblem";
import { JsonLd } from "./json-ld";
import { abs, SITE_URL } from "@/server/seo";
import { Toaster } from "sonner";

export async function Shell({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  const [settings, header, footer, messages, t] = await Promise.all([getSettings(), getNav("HEADER"), getNav("FOOTER"), getMessages(locale), getT(locale)]);
  const { store: s, seo } = settings;
  const nav = header.map((n) => ({ id: n.id, label: pick(locale, n.labelEn, n.labelSi), href: n.href, children: n.children.map((c) => ({ id: c.id, label: pick(locale, c.labelEn, c.labelSi), href: c.href })) }));
  const socials = [["Facebook", s.facebook], ["Instagram", s.instagram], ["TikTok", s.tiktok]].filter(([, u]) => /^https:\/\//.test(u));
  const wa = s.whatsapp.replace(/\D/g, "");
  return (
    <StoreProvider locale={locale} messages={messages} whatsapp={wa}>
      <a href="#main" className="sr-only z-50 bg-burgundy px-4 py-3 text-gold focus:not-sr-only focus:fixed focus:left-3 focus:top-3">{t("nav.skip")}</a>
      <LoopShapes />
      <Header nav={nav} name={s.name} logo={s.logo} announcement={pick(locale, s.announcementEn, s.announcementSi)} />
      <main id="main" className="min-h-[60vh]">{children}</main>
      <footer className="on-dark mt-24 bg-wine text-ivory/85">
        <div className="wrap grid gap-12 py-16 md:grid-cols-[1.3fr_2.2fr]">
          <div>
            <Emblem className="h-14 w-auto text-gold" />
            <p className="display mt-5 text-2xl text-gold">{pick(locale, s.taglineEn, s.taglineSi)}</p>
            <p className="mt-3 max-w-sm">{pick(locale, s.footerEn, s.footerSi)}</p>
          </div>
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            {footer.map((g) => (
              <nav key={g.id} aria-label={pick(locale, g.labelEn, g.labelSi)}>
                <h2 className="font-display text-lg text-gold">{pick(locale, g.labelEn, g.labelSi)}</h2>
                <ul className="mt-3">{g.children.map((c) => <li key={c.id}><Link href={href(locale, c.href)} className="block py-1.5 hover:text-gold">{pick(locale, c.labelEn, c.labelSi)}</Link></li>)}</ul>
              </nav>
            ))}
            {(wa || s.phone || s.email || socials.length > 0) && (
              <div>
                <h2 className="font-display text-lg text-gold">{t("footer.contact")}</h2>
                <ul className="mt-3">
                  {wa && <li><a className="block py-1.5 hover:text-gold" href={`https://wa.me/${wa}?text=${encodeURIComponent(t("wa.hello"))}`} target="_blank" rel="noopener noreferrer">{t("footer.chat")}</a></li>}
                  {s.phone && <li><a className="block py-1.5 hover:text-gold" href={`tel:${s.phone.replace(/[^\d+]/g, "")}`}>{s.phone}</a></li>}
                  {s.email && <li><a className="block break-words py-1.5 hover:text-gold" href={`mailto:${s.email}`}>{s.email}</a></li>}
                  {socials.map(([n, u]) => <li key={n}><a className="block py-1.5 hover:text-gold" href={u} target="_blank" rel="noopener noreferrer">{n}</a></li>)}
                </ul>
              </div>
            )}
          </div>
        </div>
        <div className="border-t border-gold/20"><p className="wrap py-6 text-[0.95rem]">© {new Date().getFullYear()} {s.name}. {t("footer.rights")}</p></div>
      </footer>
      <Toaster position="bottom-center" toastOptions={{ style: { background: "#3a0819", color: "#e9cf96", border: "none", borderRadius: 2, fontFamily: "inherit", fontSize: "1rem" } }} />
      <Analytics gaId={seo.gaId} pixelId={seo.metaPixelId} />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "OnlineStore", "@id": `${SITE_URL}/#org`, name: s.name, slogan: s.taglineEn, url: SITE_URL, logo: abs(s.logo || "/seed/og-default.jpg"), email: s.email || undefined, telephone: s.phone || undefined, areaServed: "LK", address: { "@type": "PostalAddress", addressCountry: "LK", streetAddress: s.addressEn || undefined }, sameAs: socials.map(([, u]) => u) }} />
    </StoreProvider>
  );
}
