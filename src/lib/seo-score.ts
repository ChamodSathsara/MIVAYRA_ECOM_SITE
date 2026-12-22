import { stripHtml } from "./utils";

export type SeoData = { titleEn?: string; titleSi?: string; descEn?: string; descSi?: string; keywords?: string; canonical?: string; ogImage?: string; noindex?: boolean };
export type SeoCheck = { ok: boolean; label: string; hint: string };

/** The checklist shown beside every SEO form. `body` is HTML or plain text. */
export function seoChecklist(input: { seo: SeoData; name: string; slug?: string; body?: string; image?: string; imageAlt?: string }): SeoCheck[] {
  const { seo, name, slug, body, image, imageAlt } = input;
  const title = seo.titleEn || name || "";
  const desc = seo.descEn || "";
  const text = stripHtml(body ?? "");
  const keyword = (seo.keywords ?? "").split(",")[0].trim().toLowerCase();
  const has = (s?: string) => !!keyword && (s ?? "").toLowerCase().includes(keyword);
  const checks: SeoCheck[] = [
    { ok: title.length >= 25 && title.length <= 60, label: `Title is ${title.length} characters`, hint: "Aim for 25–60 so that Google shows all of it." },
    { ok: desc.length >= 80 && desc.length <= 160, label: `Meta description is ${desc.length} characters`, hint: "Aim for 80–160. Say what the shopper gets." },
    { ok: !!keyword, label: "A target keyword is set", hint: "Put the most important search phrase first." },
    { ok: has(title), label: "Keyword is in the title", hint: "Use the phrase naturally, near the start." },
    { ok: has(desc), label: "Keyword is in the description", hint: "Use it once in the meta description." },
    { ok: !!(seo.titleSi && seo.descSi), label: "Sinhala title and description are filled in", hint: "Needed for the Sinhala page to rank by itself." },
    { ok: !!(seo.ogImage || image), label: "There is an image for social sharing", hint: "Add a sharing image or a main image." },
  ];
  if (slug !== undefined) checks.push({ ok: !!slug && slug.length <= 60 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug), label: "Web address is short and clean", hint: "Lowercase words joined by hyphens, up to 60 characters." });
  if (body !== undefined) checks.push({ ok: text.split(" ").filter(Boolean).length >= 40, label: `Content is ${text ? text.split(" ").length : 0} words`, hint: "Write at least 40 words of your own; avoid copied supplier text." });
  if (imageAlt !== undefined) checks.push({ ok: !!imageAlt.trim(), label: "Main image has ALT text", hint: "Describe the picture in one short sentence." });
  return checks;
}
