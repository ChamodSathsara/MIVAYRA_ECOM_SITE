import "server-only";
import { notFound, permanentRedirect } from "next/navigation";
import { href, isLocale, type Locale } from "@/i18n";
import { findRedirect } from "./data";

export const asLocale = (v: string): Locale => (isLocale(v) ? v : notFound());
/** Used when an address has no page: follows a saved redirect if the address changed, otherwise shows the 404 page. */
export async function redirectOr404(locale: Locale, path: string): Promise<never> {
  const seen = new Set([path]);
  let to = await findRedirect(path);
  while (to && !seen.has(to)) {
    seen.add(to);
    const next = await findRedirect(to);
    if (!next) permanentRedirect(href(locale, to));
    to = next;
  }
  notFound();
}
export type Search = Promise<Record<string, string | string[] | undefined>>;
export const flat = (s: Record<string, string | string[] | undefined>) => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, Array.isArray(v) ? v.join(",") : v])) as Record<string, string | undefined>;
