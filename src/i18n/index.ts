import en, { type MessageKey } from "./en";
import si from "./si";

export type { MessageKey };
/** Sinhala is switched off: the site is English only. The "si" type and Sinhala content in the database are kept so it can be turned back on. */
export type Locale = "en" | "si";
export const LOCALES: readonly Locale[] = ["en"];
export const isLocale = (v: string): v is Locale => (LOCALES as readonly string[]).includes(v);
export type Messages = Record<MessageKey, string>;
export const DEFAULTS: Record<Locale, Messages> = { en, si };

export type T = (key: MessageKey, vars?: Record<string, string | number>) => string;
export const makeT = (messages: Messages): T => (key, vars) => {
  let s = messages[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
  return s;
};

/** Text in the visitor's language, falling back to English when there is no translation. */
export const pick = (locale: Locale, en: string | null | undefined, si: string | null | undefined) => (locale === "si" && si ? si : en) ?? "";
/** English lives at the root; Sinhala lives under /si. */
export const href = (locale: Locale, path: string) => (locale === "en" || !path.startsWith("/") ? path : path === "/" ? "/si" : `/si${path}`);
