export type SettingField = { key: string; label: string; type: "text" | "textarea" | "number" | "bool" | "image" | "password"; help?: string; default: string | number | boolean };
const f = (key: string, label: string, type: SettingField["type"], def: string | number | boolean, help?: string): SettingField => ({ key, label, type, default: def, help });

/** Everything the owner can change about the business. Values live in the Setting table. */
export const SETTING_GROUPS = {
  store: {
    label: "Store details",
    fields: [
      f("name", "Brand name", "text", "MIVAYRA"),
      f("taglineEn", "Tagline (English)", "text", "Made to Be Desired."),
      f("taglineSi", "Tagline (Sinhala)", "text", ""),
      f("logo", "Logo image", "image", "", "Leave empty to use the built-in MIVAYRA ribbon emblem."),
      f("email", "Contact email", "text", ""),
      f("phone", "Phone", "text", ""),
      f("whatsapp", "WhatsApp number", "text", "", "With country code, for example 94771234567. WhatsApp buttons stay hidden while this is empty."),
      f("addressEn", "Business address (English)", "textarea", "Sri Lanka"),
      f("addressSi", "Business address (Sinhala)", "textarea", ""),
      f("facebook", "Facebook link", "text", ""),
      f("instagram", "Instagram link", "text", ""),
      f("tiktok", "TikTok link", "text", ""),
      f("announcementEn", "Announcement bar (English)", "text", "", "Leave empty to hide the bar."),
      f("announcementSi", "Announcement bar (Sinhala)", "text", ""),
      f("footerEn", "Footer note (English)", "textarea", ""),
      f("footerSi", "Footer note (Sinhala)", "textarea", ""),
    ],
  },
  checkout: {
    label: "Checkout & orders",
    fields: [
      f("orderPrefix", "Order number prefix", "text", "MV-"),
      // Payment methods: the owner turns each one on or off here. New stores start with bank transfer only.
      f("codEnabled", "Accept cash on delivery", "bool", false),
      f("codMax", "Largest order for cash on delivery (Rs.)", "number", 50000, "0 means no limit."),
      f("bankEnabled", "Accept online bank transfers", "bool", true, "Customers see your bank details at checkout and must attach their payment slip to place the order. You check the slip in the order and confirm it. Shown only when the bank details below are filled in. Add your WhatsApp number in Store details for the WhatsApp button."),
      f("bankDetails", "Bank details shown to customers", "textarea", ""),
      f("payhereEnabled", "Accept card payments (PayHere)", "bool", false, "Shown to customers only after the PayHere merchant ID and secret are added to the site's environment on Vercel."),
      f("holdHours", "Hours to hold stock for unpaid card orders", "number", 24),
      f("returnDays", "Days a customer can ask for a return after delivery", "number", 7),
      f("packagingEn", "Discreet packaging note (English)", "textarea", ""),
      f("packagingSi", "Discreet packaging note (Sinhala)", "textarea", ""),
    ],
  },
  reviews: {
    label: "Reviews",
    fields: [
      f("autoApprove", "Publish reviews without checking them first", "bool", false),
      f("guests", "Let guests write reviews", "bool", true),
    ],
  },
  seo: {
    label: "Search & analytics",
    fields: [
      f("indexable", "Allow search engines to list this site", "bool", true),
      f("titleSuffix", "Added to the end of page titles", "text", " | MIVAYRA"),
      f("ogImage", "Default social sharing image", "image", "/seed/og-default.jpg"),
      f("googleVerification", "Google Search Console code", "text", "", "Only the content value of the HTML tag Google gives you."),
      f("gaId", "Google Analytics ID", "text", "", "Looks like G-XXXXXXXXXX."),
      f("metaPixelId", "Meta Pixel ID", "text", "", "Numbers only."),
    ],
  },
} as const;

export type SettingGroup = keyof typeof SETTING_GROUPS;
export type Settings = {
  store: Record<"name" | "taglineEn" | "taglineSi" | "logo" | "email" | "phone" | "whatsapp" | "addressEn" | "addressSi" | "facebook" | "instagram" | "tiktok" | "announcementEn" | "announcementSi" | "footerEn" | "footerSi", string>;
  checkout: { orderPrefix: string; codEnabled: boolean; codMax: number; bankEnabled: boolean; bankDetails: string; payhereEnabled: boolean; holdHours: number; returnDays: number; packagingEn: string; packagingSi: string };
  reviews: { autoApprove: boolean; guests: boolean };
  seo: { indexable: boolean; titleSuffix: string; ogImage: string; googleVerification: string; gaId: string; metaPixelId: string };
};
export const defaultSettings = (g: SettingGroup) => Object.fromEntries(SETTING_GROUPS[g].fields.map((x) => [x.key, x.default]));
