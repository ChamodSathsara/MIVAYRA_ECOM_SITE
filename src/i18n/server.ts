import "server-only";
import { cache } from "react";
import { getWording } from "@/server/data";
import { DEFAULTS, makeT, type Locale, type MessageKey, type Messages } from ".";

/** Built-in wording with the owner's own edits (Admin → Wording) on top. */
export const getMessages = cache(async (locale: Locale): Promise<Messages> => {
  const edits = await getWording();
  const out = { ...DEFAULTS[locale] };
  for (const [k, v] of Object.entries(edits)) if (k in out && v[locale]) out[k as MessageKey] = v[locale]!;
  return out;
});
export const getT = async (locale: Locale) => makeT(await getMessages(locale));
