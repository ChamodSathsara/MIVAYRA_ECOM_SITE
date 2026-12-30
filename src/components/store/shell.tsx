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
import { ChatBot } from "./chat-bot";

/** Brand icons for the footer. lucide has no brand logos, so these are inline SVGs. */
const SOCIAL_ICONS: Record<string, React.ReactNode> = {
  Facebook: <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M9.1 23.7v-8H6.6v-3.7h2.5v-1.6c0-4.1 1.8-6 5.9-6 .8 0 2.1.2 2.6.3v3.3l-1.4-.1c-2 0-2.7.8-2.7 2.7v1.4h3.9l-.7 3.7h-3.2v8.2C19.4 23.2 24 18.2 24 12 24 5.4 18.6 0 12 0S0 5.4 0 12c0 5.6 3.9 10.4 9.1 11.7z" /></svg>,
  Instagram: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><rect x="2.5" y="2.5" width="19" height="19" rx="5.5" /><circle cx="12" cy="12" r="4.3" /><circle cx="17.6" cy="6.4" r="0.6" fill="currentColor" stroke="none" /></svg>,
  TikTok: <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.53.02C13.84 0 15.14.01 16.44 0c.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z" /></svg>,
};

export async function Shell({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  const [settings, header, footer, messages, t] = await Promise.all([getSettings(), getNav("HEADER"), getNav("FOOTER"), getMessages(locale), getT(locale)]);
  const { store: s, seo } = settings;
  const nav = header.map((n) => ({ id: n.id, label: pick(locale, n.labelEn, n.labelSi), href: n.href, highlight: n.highlight, children: n.children.map((c) => ({ id: c.id, label: pick(locale, c.labelEn, c.labelSi), href: c.href })) }));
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
            {socials.length > 0 && (
              <ul className="mt-6 flex gap-3">
                {socials.map(([n, u]) => (
                  <li key={n}>
                    <a href={u} target="_blank" rel="noopener noreferrer" aria-label={n} title={n} className="grid size-11 place-items-center rounded-full border border-gold/50 text-gold transition-colors duration-300 hover:bg-gold hover:text-wine [&_svg]:size-5">
                      {SOCIAL_ICONS[n]}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            {footer.map((g) => (
              <nav key={g.id} aria-label={pick(locale, g.labelEn, g.labelSi)}>
                <h2 className="font-display text-lg text-gold">{pick(locale, g.labelEn, g.labelSi)}</h2>
                <ul className="mt-3">{g.children.map((c) => <li key={c.id}><Link href={href(locale, c.href)} className="block py-1.5 hover:text-gold">{pick(locale, c.labelEn, c.labelSi)}</Link></li>)}</ul>
              </nav>
            ))}
            {(wa || s.phone || s.email) && (
              <div>
                <h2 className="font-display text-lg text-gold">{t("footer.contact")}</h2>
                <ul className="mt-3">
                  {wa && <li><a className="block py-1.5 hover:text-gold" href={`https://wa.me/${wa}?text=${encodeURIComponent(t("wa.hello"))}`} target="_blank" rel="noopener noreferrer">{t("footer.chat")}</a></li>}
                  {s.phone && <li><a className="block py-1.5 hover:text-gold" href={`tel:${s.phone.replace(/[^\d+]/g, "")}`}>{s.phone}</a></li>}
                  {s.email && <li><a className="block break-words py-1.5 hover:text-gold" href={`mailto:${s.email}`}>{s.email}</a></li>}
                </ul>
              </div>
            )}
          </div>
        </div>
        <div className="border-t border-gold/20"><p className="wrap py-6 text-[0.95rem]">© {new Date().getFullYear()} {s.name}. {t("footer.rights")}</p></div>
      </footer>
      {/* Floating chat button on every store page. Shown once a WhatsApp number is saved in Store settings. */}
      {wa && (
        <a
          href={`https://wa.me/${wa}?text=${encodeURIComponent(t("wa.hello"))}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t("footer.chat")}
          title={t("footer.chat")}
          className="fixed right-4 bottom-4 z-30 grid size-14 place-items-center rounded-full bg-[#25D366] text-white shadow-[0_10px_25px_-8px_rgb(0_0_0/0.45)] transition-transform duration-300 hover:scale-110 focus-visible:scale-110 sm:right-6 sm:bottom-6 sm:size-16"
        >
          <svg viewBox="0 0 32 32" aria-hidden="true" className="size-8 sm:size-9" fill="currentColor">
            <path d="M16.04 3C8.86 3 3.02 8.82 3.02 15.99c0 2.29.6 4.53 1.75 6.5L3 29l6.68-1.75a13 13 0 0 0 6.36 1.62h.01c7.17 0 13.01-5.82 13.01-12.99 0-3.47-1.35-6.73-3.81-9.18A12.94 12.94 0 0 0 16.04 3zm0 23.68h-.01c-1.94 0-3.85-.52-5.51-1.51l-.4-.23-3.97 1.04 1.06-3.86-.26-.4a10.73 10.73 0 0 1-1.65-5.73c0-5.95 4.85-10.79 10.81-10.79 2.89 0 5.6 1.12 7.64 3.16a10.7 10.7 0 0 1 3.16 7.63c0 5.95-4.85 10.79-10.87 10.79zm5.93-8.08c-.32-.16-1.93-.95-2.23-1.06-.3-.11-.52-.16-.73.16-.22.32-.84 1.06-1.03 1.27-.19.22-.38.24-.7.08-.32-.16-1.37-.5-2.6-1.6-.96-.86-1.61-1.91-1.8-2.23-.19-.32-.02-.5.14-.66.15-.14.32-.38.49-.57.16-.19.21-.32.32-.54.11-.22.05-.4-.03-.57-.08-.16-.73-1.76-1-2.41-.26-.63-.53-.55-.73-.56h-.62c-.22 0-.57.08-.86.4-.3.32-1.13 1.11-1.13 2.7 0 1.6 1.16 3.14 1.32 3.35.16.22 2.28 3.48 5.53 4.88.77.33 1.37.53 1.84.68.78.25 1.48.21 2.04.13.62-.09 1.93-.79 2.2-1.55.27-.76.27-1.42.19-1.55-.08-.14-.3-.22-.62-.38z" />
          </svg>
        </a>
      )}
      {/* Shop assistant: answers questions about products, prices, offers, delivery and payment. Sits above the WhatsApp button. */}
      <ChatBot />
      <Toaster position="bottom-center" toastOptions={{ style: { background: "#3a0819", color: "#e9cf96", border: "none", borderRadius: 2, fontFamily: "inherit", fontSize: "1rem" } }} />
      <Analytics gaId={seo.gaId} pixelId={seo.metaPixelId} />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "OnlineStore", "@id": `${SITE_URL}/#org`, name: s.name, slogan: s.taglineEn, url: SITE_URL, logo: abs(s.logo || "/seed/og-default.jpg"), email: s.email || undefined, telephone: s.phone || undefined, areaServed: "LK", address: { "@type": "PostalAddress", addressCountry: "LK", streetAddress: s.addressEn || undefined }, sameAs: socials.map(([, u]) => u) }} />
    </StoreProvider>
  );
}
