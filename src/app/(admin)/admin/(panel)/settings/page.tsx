import { SettingsForm } from "@/components/admin/misc";
import { Tabs } from "@/components/admin/kit";
import { guard, Head } from "@/components/admin/ui";
import { db } from "@/server/db";
import { flat, type Search } from "@/server/page-utils";
import { payhereReady } from "@/lib/payhere";
import { defaultSettings, SETTING_GROUPS, type SettingGroup } from "@/lib/settings-schema";
export const metadata = { title: "Store settings" };
export default async function Settings({ searchParams }: { searchParams: Search }) {
  await guard("settings");
  const q = flat(await searchParams), g = (q.group && q.group in SETTING_GROUPS ? q.group : "store") as SettingGroup;
  const row = await db.setting.findUnique({ where: { key: g } });
  return <><Head title="Store settings" /><div className="mb-4"><Tabs name="group" options={(Object.keys(SETTING_GROUPS) as SettingGroup[]).map((k) => ({ value: k === "store" ? "" : k, label: SETTING_GROUPS[k].label }))} /></div>{g === "checkout" && !payhereReady() && <p className="mb-4 bg-blush p-4">Card payments stay off until the PayHere keys are added to the site&apos;s environment. README.md explains how.</p>}<SettingsForm key={g} group={g} initial={{ ...defaultSettings(g), ...((row?.value ?? {}) as object) }} /></>;
}
