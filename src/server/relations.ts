import { db } from "./db";
import type { Option } from "@/components/admin/fields";
export async function loadRelations(needed: Set<string>): Promise<Record<string, Option[]>> {
  const out: Record<string, Option[]> = {};
  if (needed.has("categories")) { const c = await db.category.findMany({ orderBy: [{ sortOrder: "asc" }], include: { parent: true } }); out.categories = c.map((x) => ({ id: x.id, label: x.parent ? `${x.parent.nameEn} / ${x.nameEn}` : x.nameEn })).sort((a, b) => a.label.localeCompare(b.label)); }
  if (needed.has("products")) out.products = (await db.product.findMany({ where: { status: { not: "ARCHIVED" } }, orderBy: { nameEn: "asc" }, select: { id: true, nameEn: true, code: true } })).map((x) => ({ id: x.id, label: x.code ? `${x.code} · ${x.nameEn}` : x.nameEn }));
  if (needed.has("blogCategories")) out.blogCategories = (await db.blogCategory.findMany({ orderBy: { sortOrder: "asc" } })).map((x) => ({ id: x.id, label: x.nameEn }));
  if (needed.has("sizeGuides")) out.sizeGuides = (await db.sizeGuide.findMany({ orderBy: { sortOrder: "asc" } })).map((x) => ({ id: x.id, label: x.name }));
  if (needed.has("nav")) out.nav = (await db.navItem.findMany({ where: { parentId: null }, orderBy: [{ menu: "desc" }, { sortOrder: "asc" }] })).map((x) => ({ id: x.id, label: `${x.menu === "HEADER" ? "Top menu" : "Footer"} / ${x.labelEn}` }));
  return out;
}
