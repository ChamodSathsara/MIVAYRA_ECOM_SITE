import { WordingForm } from "@/components/admin/misc";
import { guard, Head } from "@/components/admin/ui";
import { db } from "@/server/db";
import { DEFAULTS, type MessageKey } from "@/i18n";
export const metadata = { title: "Wording" };
export default async function Wording() {
  await guard("settings");
  const e = ((await db.setting.findUnique({ where: { key: "wording" } }))?.value ?? {}) as Record<string, { en?: string; si?: string }>;
  return <><Head title="Wording" intro="Every button, label and message on the website, in English and Sinhala. Keep anything in {curly brackets}: the website fills it in." /><WordingForm key={JSON.stringify(e).length} rows={(Object.keys(DEFAULTS.en) as MessageKey[]).map((key) => ({ key, en: e[key]?.en ?? DEFAULTS.en[key], si: e[key]?.si ?? DEFAULTS.si[key], edited: !!e[key] }))} /></>;
}
