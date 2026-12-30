"use server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { db } from "../db";
import { currentUser, Forbidden, requirePermission } from "../auth";
import { audit } from "../audit";
import { refresh } from "../data";
import { cleanHtml } from "../sanitize";
import { moveAddress } from "../slugs";
import { recountReviews } from "../reviews";
import { changeStatus, markPaid, OrderError, placeStaffOrder, receiveReturn, refundOrder } from "../orders";
import { removeFile, signDirectUpload, cloudinaryReady, store } from "../storage";
import { sendMail } from "../mail";
import { SITE_URL } from "../seo";
import { resource } from "@/admin/resources";
import type { Field, Resource } from "@/admin/types";
import { DISTRICTS, normalisePhone, slugify, dayStart } from "@/lib/utils";
import { SETTING_GROUPS, type SettingGroup } from "@/lib/settings-schema";
import { DEFAULTS } from "@/i18n";
import type { OrderStatus, PaymentMethod, Prisma } from "@/generated/prisma/client";

export type AdminResult = { ok: true; id?: string; message?: string } | { ok: false; error: string; fields?: Record<string, string> };
class Bad extends Error { constructor(message: string, public fields?: Record<string, string>) { super(message); } }

/** Turns every expected problem into a message a person can act on; anything else is logged and kept private. */
async function run(fn: () => Promise<{ id?: string; message?: string } | void>): Promise<AdminResult> {
  try {
    return { ok: true, ...(await fn()) };
  } catch (e) {
    if (e instanceof Bad) return { ok: false, error: e.message, fields: e.fields };
    if (e instanceof OrderError) return { ok: false, error: e.code === "coupon" ? "That coupon can't be used for this order." : e.message };
    if (e instanceof Forbidden) return { ok: false, error: e.message };
    if (e instanceof z.ZodError) return { ok: false, error: "Please check the highlighted fields.", fields: Object.fromEntries(e.issues.map((i) => [i.path.join("."), i.message])) };
    const code = (e as { code?: string }).code;
    if (code === "P2002") return { ok: false, error: "Something with that name, code or web address already exists." };
    if (code === "P2003") return { ok: false, error: "This is still used elsewhere, so it can't be deleted." };
    if (code === "P2025") return { ok: false, error: "This no longer exists. Reload the page." };
    console.error(e);
    return { ok: false, error: "That didn't work. Please try again." };
  }
}

// ───────────── generic resources ─────────────
type Delegate = { findMany: (a?: object) => Promise<Record<string, unknown>[]>; findUnique: (a: object) => Promise<Record<string, unknown> | null>; create: (a: object) => Promise<{ id: string }>; update: (a: object) => Promise<{ id: string }>; delete: (a: object) => Promise<unknown>; count: (a?: object) => Promise<number>; aggregate: (a: object) => Promise<{ _max: { sortOrder: number | null } }> };
const table = (c: unknown, r: Resource) => (c as Record<string, Delegate>)[r.model];

const seoSchema = z.object({ titleEn: z.string(), titleSi: z.string(), descEn: z.string(), descSi: z.string(), keywords: z.string(), canonical: z.string(), ogImage: z.string(), noindex: z.boolean() }).partial();
const cleanSeo = (v: unknown) => {
  const s = seoSchema.parse(v ?? {});
  if (s.canonical && !/^(\/|https:\/\/)/.test(s.canonical)) throw new Bad("The canonical address must start with / or https://", { seo: "Check the canonical address." });
  return Object.fromEntries(Object.entries(s).map(([k, x]) => [k, typeof x === "string" ? x.trim().slice(0, 500) : x]).filter(([, x]) => x)) as Prisma.InputJsonObject;
};
const safeLink = (v: string) => /^(\/(?!\/)|https:\/\/|mailto:|tel:|#)/.test(v);

function readField(f: Field, raw: unknown, all: Record<string, unknown>): unknown {
  const s = typeof raw === "string" ? raw.trim() : raw;
  const miss = () => { if (f.required) throw new Bad("Please check the highlighted fields.", { [f.name]: "Please fill this in." }); return null; };
  const bad = (m: string): never => { throw new Bad("Please check the highlighted fields.", { [f.name]: m }); };
  switch (f.type) {
    case "bool": return !!raw;
    case "int": case "money": {
      if (s === "" || s === null || s === undefined) return miss();
      const n = Number(s);
      if (!Number.isInteger(n)) bad("Enter a whole number.");
      if (n < (f.min ?? 0)) bad(`Enter ${f.min ?? 0} or more.`);
      if (n > (f.max ?? 100_000_000)) bad(`Enter ${f.max ?? 100_000_000} or less.`);
      return n;
    }
    case "date": case "datetime": {
      if (!s) return miss();
      const d = f.type === "date" ? dayStart(String(s).slice(0, 10)) : new Date(`${String(s).slice(0, 16)}:00+05:30`);
      return Number.isNaN(d.getTime()) ? bad("Enter a valid date.") : d;
    }
    case "slug": { const v = slugify(String(s || all[f.from] || "")); return v || bad("Use letters and numbers in English."); }
    case "select": return !s ? miss() : f.options.some((o) => o.value === s) ? s : bad("Choose one from the list.");
    case "checks": return z.array(z.string()).parse(raw ?? []).filter((v) => f.options.some((o) => o.value === v) || v === "*");
    case "tags": return [...new Set((Array.isArray(raw) ? raw : String(raw ?? "").split(",")).map((t) => String(t).trim()).filter(Boolean))].slice(0, 40);
    case "relation": return s ? String(s) : miss();
    case "relations": { const v = z.array(z.string()).max(50).parse(raw ?? []); return f.required && !v.length ? miss() : v; }
    case "rows": return z.array(z.record(z.string(), z.unknown())).max(60).parse(raw ?? []).map((r) => Object.fromEntries(f.columns.map((c) => [c.name, c.type === "number" ? (r[c.name] === "" || r[c.name] == null ? "" : Number(r[c.name]) || 0) : String(r[c.name] ?? "").trim()]))).filter((r) => Object.values(r)[0] !== "");
    case "html": { const h = cleanHtml(String(raw ?? "")); return h && h !== "<p></p>" ? h : f.name.endsWith("Si") ? null : ""; }
    case "seo": return cleanSeo(raw);
    case "color": return s ? (/^#[0-9a-f]{6}$/i.test(String(s)) ? s : bad("Use a colour like #520E27.")) : miss();
    case "image": return s ? (/^(\/(?!\/)|https:\/\/res\.cloudinary\.com\/)/.test(String(s)) ? s : bad("Upload the picture or choose one from the library.")) : miss();
    default: return s ? String(s).slice(0, 5000) : miss();
  }
}

export async function saveResource(key: string, id: string | null, values: Record<string, unknown>): Promise<AdminResult> {
  return run(async () => {
    const r = resource(key);
    if (!r) throw new Bad("Unknown page.");
    const user = await requirePermission(r.permission);
    if (r.fixed && !id) throw new Bad("These entries can't be added.");
    const data: Record<string, unknown> = {};
    const fields: Record<string, string> = {};
    for (const f of r.fields) {
      try { data[f.name] = readField(f, values[f.name], values); } catch (e) { if (e instanceof Bad && e.fields) Object.assign(fields, e.fields); else throw e; }
    }
    if (Object.keys(fields).length) throw new Bad("Please check the highlighted fields.", fields);

    // Rules that belong to one kind of record.
    if (key === "coupons") {
      data.code = String(data.code).toUpperCase().replace(/\s+/g, "");
      data.value ??= 0; data.minSubtotal ??= 0;
      if (data.type === "PERCENT" && (Number(data.value) < 1 || Number(data.value) > 100)) throw new Bad("Enter a percentage from 1 to 100.", { value: "1 to 100" });
      if (data.type === "FIXED" && Number(data.value) < 1) throw new Bad("Enter how many rupees to take off.", { value: "1 or more" });
    }
    if (key === "bundles" && (data.productIds as string[]).length < 2) throw new Bad("Choose at least two products.", { productIds: "Choose at least two." });
    if ((key === "banners" || key === "menus") && data.href && !safeLink(String(data.href))) throw new Bad("Check the link.", { href: "Start with / or https://" });
    if (key === "menus") data.href ??= "";
    if (key === "redirects") {
      for (const k of ["fromPath", "toPath"]) if (!String(data[k]).startsWith("/") || String(data[k]).startsWith("//")) throw new Bad("Addresses must start with /", { [k]: "Start with /" });
      if (data.fromPath === data.toPath) throw new Bad("The two addresses are the same.");
    }
    if (key === "posts") { data.publishAt ??= new Date(); if (data.status === "PUBLISHED" && (data.publishAt as Date) > new Date()) data.status = "SCHEDULED"; }
    if (key === "roles") {
      const mine = user.adminRole!.permissions;
      if (id && (await db.adminRole.findUnique({ where: { id } }))?.permissions.includes("*")) throw new Bad("The owner role always has full access and can't be changed.");
      const wanted = data.permissions as string[];
      if (wanted.includes("*") || (!mine.includes("*") && wanted.some((p) => !mine.includes(p)))) throw new Bad("You can only give permissions that you have yourself.");
    }
    if ((key === "categories" || key === "menus") && id && data.parentId) {
      let p: string | null = String(data.parentId);
      while (p) {
        if (p === id) throw new Bad("A record can't sit inside itself.", { parentId: "Choose another parent." });
        p = ((await table(db, r).findUnique({ where: { id: p } }))?.parentId as string | null) ?? null;
      }
    }

    const saved = await db.$transaction(async (tx) => {
      const t = table(tx, r);
      const before = id ? await t.findUnique({ where: { id } }) : null;
      if (id && !before) throw new Bad("This no longer exists. Reload the page.");
      const { productIds, ...rest } = data as { productIds?: string[] };
      const out: Record<string, unknown> = rest;
      if (key === "bundles") out.items = { ...(id ? { deleteMany: {} } : {}), create: productIds!.map((productId) => ({ productId })) };
      if (key === "posts") out.products = { [id ? "set" : "connect"]: productIds!.map((x) => ({ id: x })) };
      if (!id && r.sortable) out.sortOrder = ((await t.aggregate({ _max: { sortOrder: true } }))._max.sortOrder ?? -1) + 1;
      const row = id ? await t.update({ where: { id }, data: out }) : await t.create({ data: out });
      if (r.publicPath && before?.slug && before.slug !== data.slug) await moveAddress(tx, r.publicPath + before.slug, r.publicPath + data.slug);
      return row;
    });
    await audit(user, id ? "update" : "create", r.label, saved.id, String(data[r.title] ?? ""));
    refresh(...r.tags);
    return { id: saved.id };
  });
}

export async function deleteResource(key: string, id: string): Promise<AdminResult> {
  return run(async () => {
    const r = resource(key);
    if (!r || r.fixed) throw new Bad("This can't be deleted.");
    const user = await requirePermission(r.permission);
    const row = await table(db, r).findUnique({ where: { id } });
    if (!row) return;
    if (key === "roles") {
      if ((row.permissions as string[]).includes("*")) throw new Bad("The owner role can't be deleted.");
      if (await db.user.count({ where: { adminRoleId: id } })) throw new Bad("Move the people with this role to another role first.");
    }
    if (key === "suppliers" && (await db.purchaseOrder.count({ where: { supplierId: id } }))) throw new Bad("This supplier has purchase orders. Turn off “Active” instead.");
    await table(db, r).delete({ where: { id } });
    await audit(user, "delete", r.label, id, String(row[r.title] ?? ""), row);
    refresh(...r.tags);
  });
}
export async function moveResource(key: string, id: string, dir: -1 | 1): Promise<AdminResult> {
  return run(async () => {
    const r = resource(key);
    if (!r?.sortable) throw new Bad("This list can't be reordered.");
    await requirePermission(r.permission);
    const row = await table(db, r).findUnique({ where: { id } });
    if (!row) throw new Bad("This no longer exists.");
    const group: Record<string, unknown> = {};
    for (const k of ["parentId", "menu", "kind", "placement"]) if (k in row) group[k] = row[k];
    const list = await table(db, r).findMany({ where: group, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] });
    const i = list.findIndex((x) => x.id === id), j = i + dir;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    await db.$transaction(list.map((x, n) => (table(db, r).update({ where: { id: x.id }, data: { sortOrder: n } }) as unknown as Prisma.PrismaPromise<unknown>)));
    refresh(...r.tags);
  });
}
export async function toggleResource(key: string, id: string, name: string, value: boolean): Promise<AdminResult> {
  return run(async () => {
    const r = resource(key);
    if (!r?.fields.some((f) => f.name === name && f.type === "bool")) throw new Bad("This can't be changed here.");
    const user = await requirePermission(r.permission);
    await table(db, r).update({ where: { id }, data: { [name]: !!value } });
    await audit(user, "update", r.label, id, `${name}: ${value ? "on" : "off"}`);
    refresh(...r.tags);
  });
}

// ───────────── products ─────────────
const int = (min = 0) => z.coerce.number("Enter a number.").int("Enter a whole number.").min(min, `Enter ${min} or more.`).max(100_000_000);
const optInt = z.union([z.literal("").transform(() => null), z.null(), int()]);
const imgUrl = z.string().regex(/^(\/(?!\/)|https:\/\/res\.cloudinary\.com\/)/, "Upload the picture or choose one from the library.");
const productSchema = z.object({
  code: z.string().trim().toUpperCase().max(30).regex(/^[A-Z0-9-]*$/, "Use letters, numbers and dashes only."), nameEn: z.string().trim().min(2, "Please fill this in.").max(140), nameSi: z.string().trim().max(200), slug: z.string(), shortEn: z.string().trim().max(400), shortSi: z.string().trim().max(600), descEn: z.string(), descSi: z.string(), careEn: z.string(), careSi: z.string(),
  status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]), price: int(1), compareAt: optInt, cost: int(), tags: z.array(z.string()), keywords: z.array(z.string()), featured: z.boolean(), bestSeller: z.boolean(), giftBoxOk: z.boolean(), isFree: z.boolean(),
  videoUrl: z.string().trim().refine((v) => !v || /^(\/uploads\/|https:\/\/(res\.cloudinary\.com|(www\.)?youtube\.com|youtu\.be)\/)/.test(v), "Upload a video or paste a YouTube link."), sizeGuideId: z.string().nullable(), publishedAt: z.string(),
  categoryIds: z.array(z.string()).min(1, "Choose at least one category."), relatedIds: z.array(z.string()).max(12), seo: z.unknown(),
  images: z.array(z.object({ url: imgUrl, alt: z.string().trim().max(250), altSi: z.string().trim().max(250).nullable(), colorName: z.string().nullable() })).max(40),
  variants: z.array(z.object({ id: z.string().nullable(), sku: z.string().trim().max(60), size: z.string().trim().min(1, "Enter a size.").max(30), colorName: z.string().trim().max(40), colorNameSi: z.string().trim().max(60).nullable(), colorHex: z.string().regex(/^#[0-9a-f]{6}$/i, "Use a colour like #520E27."), price: optInt, stock: int(), lowStockAt: int(), active: z.boolean() })).min(1, "Add at least one size.").max(200),
});
export type ProductInput = z.input<typeof productSchema>;

export async function saveProduct(id: string | null, input: ProductInput): Promise<AdminResult> {
  return run(async () => {
    const user = await requirePermission("catalog");
    const v = productSchema.parse(input);
    const slug = slugify(v.slug || v.nameEn);
    if (!slug) throw new Bad("Use English letters in the web address.", { slug: "Use letters and numbers in English." });
    if (v.compareAt && v.compareAt <= v.price) throw new Bad("The “was” price must be higher than the price.", { compareAt: "Must be higher than the price." });
    const seen = new Set<string>();
    for (const x of v.variants) { const k = `${x.size}|${x.colorName}`.toLowerCase(); if (seen.has(k)) throw new Bad(`${[x.colorName, x.size].filter(Boolean).join(", ")} is listed twice.`); seen.add(k); }
    const { variants, images, categoryIds, relatedIds, seo, publishedAt, code: wantCode, ...rest } = v;
    const code = wantCode || (id ? (await db.product.findUnique({ where: { id }, select: { code: true } }))?.code : null) || (await nextProductCode());
    if (await db.product.findFirst({ where: { code, NOT: id ? { id } : undefined }, select: { id: true } })) throw new Bad(`Another product already uses the code ${code}.`, { code: "This code is already used." });
    const data = {
      ...rest, slug, code, nameSi: v.nameSi || null, shortEn: v.shortEn || null, shortSi: v.shortSi || null, descEn: cleanHtml(v.descEn) || null, descSi: cleanHtml(v.descSi) || null, careEn: cleanHtml(v.careEn) || null, careSi: cleanHtml(v.careSi) || null,
      videoUrl: v.videoUrl || null, sizeGuideId: v.sizeGuideId || null, seo: cleanSeo(seo), publishedAt: publishedAt ? new Date(`${publishedAt.slice(0, 16)}:00+05:30`) : new Date(), tags: v.tags.map((t) => t.trim().toLowerCase()).filter(Boolean),
    };
    const sku = (x: (typeof variants)[number], n: number) => x.sku || `${slug.split("-").map((w) => w[0]).join("").slice(0, 5).toUpperCase()}-${(x.colorName || "STD").slice(0, 3).toUpperCase()}-${x.size.replace(/\s+/g, "").toUpperCase()}-${(Date.now() + n).toString(36).slice(-4).toUpperCase()}`;
    const saved = await db.$transaction(async (tx) => {
      const before = id ? await tx.product.findUniqueOrThrow({ where: { id }, include: { variants: true } }) : null;
      const product = id ? await tx.product.update({ where: { id }, data: { ...data, related: { set: relatedIds.filter((x) => x !== id).map((x) => ({ id: x })) } } }) : await tx.product.create({ data: { ...data, related: { connect: relatedIds.map((x) => ({ id: x })) } } });
      await tx.productCategory.deleteMany({ where: { productId: product.id } });
      await tx.productCategory.createMany({ data: categoryIds.map((categoryId, i) => ({ productId: product.id, categoryId, primary: i === 0 })) });
      await tx.productImage.deleteMany({ where: { productId: product.id } });
      await tx.productImage.createMany({ data: images.map((x, i) => ({ ...x, altSi: x.altSi || null, colorName: x.colorName || null, productId: product.id, sortOrder: i })) });
      const keep = variants.map((x) => x.id).filter((x): x is string => !!x);
      await tx.variant.deleteMany({ where: { productId: product.id, id: { notIn: keep } } });
      for (const [n, x] of variants.entries()) {
        const { id: vid, stock, ...f } = x;
        const row = { ...f, sku: sku(x, n), colorNameSi: x.colorNameSi || null, sortOrder: n };
        if (vid) {
          const old = before?.variants.find((o) => o.id === vid);
          if (!old) throw new Bad("A size was changed by someone else. Reload the page.");
          // Stock is corrected in Inventory once a size exists, so that a save here can't undo a sale made meanwhile.
          await tx.variant.update({ where: { id: vid }, data: row });
        } else {
          const made = await tx.variant.create({ data: { ...row, stock, productId: product.id } });
          if (stock) await tx.stockMovement.create({ data: { variantId: made.id, delta: stock, reason: "Opening stock", by: user.email } });
        }
      }
      if (before && before.slug !== slug) await moveAddress(tx, `/product/${before.slug}`, `/product/${slug}`);
      return product;
    }, { timeout: 20_000 });
    await audit(user, id ? "update" : "create", "Products", saved.id, v.nameEn);
    refresh("catalog");
    return { id: saved.id };
  });
}
/** The next free code in the MV-1001, MV-1002… series. */
async function nextProductCode() {
  const codes = await db.product.findMany({ where: { code: { startsWith: "MV-" } }, select: { code: true } });
  const top = Math.max(1000, ...codes.map((c) => Number(c.code?.slice(3))).filter((n) => Number.isInteger(n)));
  return `MV-${top + 1}`;
}
export async function duplicateProduct(id: string): Promise<AdminResult> {
  return run(async () => {
    const user = await requirePermission("catalog");
    const p = await db.product.findUniqueOrThrow({ where: { id }, include: { images: true, variants: true, categories: true, related: true } });
    const { id: _i, createdAt: _c, updatedAt: _u, ratingAvg: _a, ratingCount: _r, soldCount: _s, images, variants, categories, related, seo, ...rest } = p;
    const tail = Date.now().toString(36).slice(-4);
    const copy = await db.product.create({ data: {
      ...rest, seo: { ...(seo as object), canonical: undefined } as Prisma.InputJsonObject, nameEn: `${p.nameEn} (copy)`, code: await nextProductCode(), slug: `${p.slug.slice(0, 80)}-copy-${tail}`, status: "DRAFT", publishedAt: new Date(),
      images: { create: images.map(({ id: _x, productId: _p, ...i }) => i) }, variants: { create: variants.map(({ id: _x, productId: _p, stock: _st, ...x }) => ({ ...x, stock: 0, sku: `${x.sku}-${tail}`.toUpperCase() })) },
      categories: { create: categories.map((c) => ({ categoryId: c.categoryId, primary: c.primary })) }, related: { connect: related.map((r) => ({ id: r.id })) },
    } });
    await audit(user, "duplicate", "Products", copy.id, copy.nameEn);
    return { id: copy.id };
  });
}
export async function setProductStatus(ids: string[], status: "DRAFT" | "ACTIVE" | "ARCHIVED"): Promise<AdminResult> {
  return run(async () => {
    const user = await requirePermission("catalog");
    z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]).parse(status);
    const { count } = await db.product.updateMany({ where: { id: { in: z.array(z.string()).max(500).parse(ids) } }, data: { status } });
    await audit(user, "status", "Products", ids.length === 1 ? ids[0] : null, `${count} set to ${status.toLowerCase()}`, { ids });
    refresh("catalog");
  });
}
export async function deleteProduct(id: string): Promise<AdminResult> {
  return run(async () => {
    const user = await requirePermission("catalog");
    const p = await db.product.findUniqueOrThrow({ where: { id } });
    await db.product.delete({ where: { id } });
    await audit(user, "delete", "Products", id, p.nameEn);
    refresh("catalog", "reviews");
  });
}

// ───────────── stock & purchasing ─────────────
export async function adjustStock(variantId: string, delta: number, reason: string): Promise<AdminResult> {
  return run(async () => {
    const user = await requirePermission("inventory");
    const v = z.object({ delta: z.number().int().refine((n) => n !== 0, "Enter a number other than 0."), reason: z.string().trim().min(2, "Give a reason.").max(120) }).parse({ delta, reason });
    await db.$transaction(async (tx) => {
      const { count } = await tx.variant.updateMany({ where: { id: variantId, stock: { gte: -v.delta } }, data: { stock: { increment: v.delta } } });
      if (!count) throw new Bad("Stock can't go below zero.");
      await tx.stockMovement.create({ data: { variantId, delta: v.delta, reason: v.reason, by: user.email } });
    });
    await audit(user, "stock", "Inventory", variantId, `${v.delta > 0 ? "+" : ""}${v.delta}: ${v.reason}`);
    refresh("catalog");
  });
}
export async function savePurchase(id: string | null, input: { supplierId: string; note: string; items: { variantId: string; qty: number; unitCost: number }[]; ordered: boolean }): Promise<AdminResult> {
  return run(async () => {
    const user = await requirePermission("inventory");
    const v = z.object({ supplierId: z.string().min(1, "Choose a supplier."), note: z.string().max(1000), ordered: z.boolean(), items: z.array(z.object({ variantId: z.string().min(1), qty: int(1), unitCost: int() })).min(1, "Add at least one item.").max(200) }).parse(input);
    const total = v.items.reduce((s, i) => s + i.qty * i.unitCost, 0);
    const data = { supplierId: v.supplierId, note: v.note || null, total, status: v.ordered ? ("ORDERED" as const) : ("DRAFT" as const) };
    const saved = await db.$transaction(async (tx) => {
      if (!id) return tx.purchaseOrder.create({ data: { ...data, items: { create: v.items } } });
      const old = await tx.purchaseOrder.findUniqueOrThrow({ where: { id } });
      if (!["DRAFT", "ORDERED"].includes(old.status)) throw new Bad("This purchase is closed and can't be changed.");
      return tx.purchaseOrder.update({ where: { id }, data: { ...data, items: { deleteMany: {}, create: v.items } } });
    });
    await audit(user, id ? "update" : "create", "Purchases", saved.id, `PO-${1000 + saved.seq}`);
    return { id: saved.id };
  });
}
export async function closePurchase(id: string, how: "RECEIVED" | "CANCELLED"): Promise<AdminResult> {
  return run(async () => {
    const user = await requirePermission("inventory");
    z.enum(["RECEIVED", "CANCELLED"]).parse(how);
    await db.$transaction(async (tx) => {
      const { count } = await tx.purchaseOrder.updateMany({ where: { id, status: { in: ["DRAFT", "ORDERED"] } }, data: { status: how, ...(how === "RECEIVED" ? { receivedAt: new Date() } : {}) } });
      if (!count) throw new Bad("This purchase is already closed.");
      if (how === "CANCELLED") return;
      const po = await tx.purchaseOrder.findUniqueOrThrow({ where: { id }, include: { items: { include: { variant: { include: { product: { include: { variants: true } } } } } } } });
      // Weighted average cost across everything the shop holds of each product.
      const cost = new Map<string, { units: number; value: number }>();
      for (const i of po.items) {
        const p = i.variant.product;
        const c = cost.get(p.id) ?? { units: p.variants.reduce((s, x) => s + x.stock, 0), value: p.variants.reduce((s, x) => s + x.stock, 0) * p.cost };
        cost.set(p.id, { units: c.units + i.qty, value: c.value + i.qty * i.unitCost });
        await tx.variant.update({ where: { id: i.variantId }, data: { stock: { increment: i.qty } } });
        await tx.stockMovement.create({ data: { variantId: i.variantId, delta: i.qty, reason: "Purchase received", ref: `PO-${1000 + po.seq}`, by: user.email } });
      }
      for (const [productId, c] of cost) if (c.units > 0) await tx.product.update({ where: { id: productId }, data: { cost: Math.round(c.value / c.units) } });
    }, { timeout: 20_000 });
    await audit(user, how === "RECEIVED" ? "receive" : "cancel", "Purchases", id);
    refresh("catalog");
  });
}

// ───────────── orders ─────────────
export async function setOrderStatus(id: string, to: OrderStatus, extra: { note?: string; courier?: string; trackingNo?: string } = {}): Promise<AdminResult> {
  return run(async () => {
    const user = await requirePermission("orders");
    if (to === "SHIPPED") await db.order.update({ where: { id }, data: { courier: extra.courier?.trim().slice(0, 80) || null, trackingNo: extra.trackingNo?.trim().slice(0, 80) || null } });
    const o = await changeStatus(id, to, { by: user.email, note: extra.note?.trim().slice(0, 500) });
    await audit(user, "status", "Orders", id, `Order ${1000 + o.seq}: ${to.toLowerCase()}`);
    if (to === "CANCELLED") refresh("catalog");
    if (o.email && ["CONFIRMED", "SHIPPED", "CANCELLED"].includes(to)) await sendMail(o.email, `Your MIVAYRA order ${1000 + o.seq}`, [`Hello ${o.name},`, { CONFIRMED: "We've confirmed your order and are getting it ready.", SHIPPED: `Your parcel is on its way.${extra.trackingNo ? ` Tracking number: ${extra.trackingNo}.` : ""}`, CANCELLED: "Your order has been cancelled." }[to as "CONFIRMED"]], { label: "See your order", url: `${SITE_URL}${o.locale === "si" ? "/si" : ""}/order/${o.token}` });
  });
}
export async function confirmPayment(id: string, reference: string): Promise<AdminResult> {
  return run(async () => {
    const user = await requirePermission("payments");
    const o = await db.order.findUniqueOrThrow({ where: { id } });
    await markPaid(id, { method: o.paymentMethod, amount: o.total, reference: reference.trim().slice(0, 80) || null, by: user.email });
    await audit(user, "paid", "Orders", id, `Order ${1000 + o.seq} marked as paid`);
    // A verified payment confirms a new order straight away.
    if (o.status === "PENDING") {
      await changeStatus(id, "CONFIRMED", { by: user.email, note: "Payment verified" });
      if (o.email) await sendMail(o.email, `Your MIVAYRA order ${1000 + o.seq}`, [`Hello ${o.name},`, "We have received your payment and confirmed your order. We are getting it ready."], { label: "See your order", url: `${SITE_URL}/order/${o.token}` }).catch(() => false);
    }
  });
}
export async function rejectSlip(id: string): Promise<AdminResult> {
  return run(async () => {
    const user = await requirePermission("payments");
    await db.$transaction([db.payment.updateMany({ where: { orderId: id, status: "REVIEW" }, data: { status: "FAILED" } }), db.order.updateMany({ where: { id, paymentStatus: "REVIEW" }, data: { paymentStatus: "UNPAID" } })]);
    await audit(user, "slip rejected", "Orders", id);
  });
}
export async function giveRefund(id: string, amount: number, method: string, reference: string, reason: string): Promise<AdminResult> {
  return run(async () => {
    const user = await requirePermission("payments");
    const v = z.object({ amount: int(1), method: z.string().trim().min(2, "Choose how you refunded it.").max(40), reference: z.string().trim().max(80), reason: z.string().trim().max(300) }).parse({ amount, method, reference, reason });
    await refundOrder(id, { ...v, reference: v.reference || null, reason: v.reason || null, by: user.email });
    await audit(user, "refund", "Orders", id, `Rs. ${v.amount}`, v);
  });
}
export async function saveOrderNote(id: string, staffNote: string): Promise<AdminResult> {
  return run(async () => { const u = await requirePermission("orders"); await db.order.update({ where: { id }, data: { staffNote: staffNote.trim().slice(0, 2000) || null } }); await audit(u, "note", "Orders", id); });
}
export async function handleReturn(id: string, how: "APPROVED" | "REJECTED" | "RESTOCK" | "WRITE_OFF", note: string): Promise<AdminResult> {
  return run(async () => {
    const user = await requirePermission("orders");
    if (how === "RESTOCK" || how === "WRITE_OFF") { await receiveReturn(id, how === "RESTOCK", user.email); refresh("catalog"); }
    else {
      const { count } = await db.returnRequest.updateMany({ where: { id, status: "REQUESTED" }, data: { status: z.enum(["APPROVED", "REJECTED"]).parse(how), staffNote: note.trim().slice(0, 500) || null } });
      if (!count) throw new Bad("This return has already been handled.");
    }
    await audit(user, how.toLowerCase(), "Returns", id, note);
  });
}
const staffOrder = z.object({
  items: z.array(z.object({ variantId: z.string(), qty: int(1) })).min(1, "Add at least one item."), name: z.string().trim().min(2, "Please fill this in."), phone: z.string().transform((p, c) => normalisePhone(p) ?? (c.addIssue({ code: "custom", message: "Enter a Sri Lankan phone number." }), z.NEVER)),
  email: z.union([z.literal(""), z.email("Enter a valid email address.")]), line1: z.string().trim().min(3, "Please fill this in."), city: z.string().trim().min(2, "Please fill this in."), district: z.enum(DISTRICTS, "Choose a district."), method: z.enum(["COD", "BANK_TRANSFER"]), source: z.enum(["WHATSAPP", "PHONE", "FACEBOOK", "INSTAGRAM", "TIKTOK"]), couponCode: z.string().trim(), note: z.string().trim().max(500),
});
export async function createStaffOrder(input: z.input<typeof staffOrder>): Promise<AdminResult> {
  return run(async () => {
    const user = await requirePermission("orders");
    const v = staffOrder.parse(input);
    const o = await placeStaffOrder(v.items, { name: v.name, phone: v.phone, email: v.email || null, line1: v.line1, line2: null, city: v.city, district: v.district, surprise: false, recipientName: null, recipientPhone: null, deliveryDate: null, note: v.note || null }, { method: v.method as PaymentMethod, source: v.source, couponCode: v.couponCode.toUpperCase() || null, by: user.email });
    await audit(user, "create", "Orders", o.id, `Order ${1000 + o.seq} from ${v.source.toLowerCase()}`);
    refresh("catalog");
    return { id: o.id };
  });
}

// ───────────── reviews ─────────────
export async function moderateReview(id: string, how: "APPROVED" | "HIDDEN" | "DELETE"): Promise<AdminResult> {
  return run(async () => {
    const user = await requirePermission("reviews");
    const r = how === "DELETE" ? await db.review.delete({ where: { id } }) : await db.review.update({ where: { id }, data: { status: z.enum(["APPROVED", "HIDDEN"]).parse(how) } });
    await recountReviews(r.productId);
    await audit(user, how.toLowerCase(), "Reviews", id, r.body.slice(0, 80));
    refresh("reviews", "catalog");
  });
}
export async function replyReview(id: string, reply: string): Promise<AdminResult> {
  return run(async () => { const u = await requirePermission("reviews"); const t = reply.trim().slice(0, 1000); await db.review.update({ where: { id }, data: { reply: t || null, repliedAt: t ? new Date() : null } }); await audit(u, "reply", "Reviews", id, t.slice(0, 80)); refresh("reviews"); });
}

// ───────────── customers & staff ─────────────
export async function updateCustomer(id: string, v: { disabled: boolean; adminNote: string }): Promise<AdminResult> {
  return run(async () => { const u = await requirePermission("customers"); const { count } = await db.user.updateMany({ where: { id, role: "CUSTOMER" }, data: { disabled: !!v.disabled, adminNote: String(v.adminNote).trim().slice(0, 2000) || null } }); if (!count) throw new Bad("Customer not found."); await audit(u, "update", "Customers", id, v.disabled ? "Account turned off" : "Updated"); });
}
export async function saveStaff(id: string | null, input: { name: string; email: string; password: string; adminRoleId: string; disabled: boolean }): Promise<AdminResult> {
  return run(async () => {
    const me = await requirePermission("staff");
    const v = z.object({ name: z.string().trim().min(2, "Please fill this in.").max(80), email: z.email("Enter a valid email address."), password: z.union([z.literal(""), z.string().min(10, "Use at least 10 characters.").max(100)]), adminRoleId: z.string().min(1, "Choose a role."), disabled: z.boolean() }).parse(input);
    if (!id && !v.password) throw new Bad("Set a password for the new account.", { password: "Use at least 10 characters." });
    const isOwner = me.adminRole!.permissions.includes("*");
    const role = await db.adminRole.findUniqueOrThrow({ where: { id: v.adminRoleId } });
    const old = id ? await db.user.findUniqueOrThrow({ where: { id, role: "STAFF" }, include: { adminRole: true } }) : null;
    // Nobody can create, promote or reset an account that is more powerful than their own.
    const above = (perms: string[]) => !isOwner && perms.some((p) => !me.adminRole!.permissions.includes(p));
    if (above(role.permissions) || above(old?.adminRole?.permissions ?? [])) throw new Bad("You can't manage an account with more access than yours.");
    if (old?.adminRole?.permissions.includes("*") && (v.disabled || !role.permissions.includes("*")) && (await db.user.count({ where: { disabled: false, id: { not: old.id }, adminRole: { permissions: { has: "*" } } } })) === 0) throw new Bad("The store needs at least one active owner.");
    const email = v.email.toLowerCase();
    const data = { name: v.name, email, adminRoleId: role.id, disabled: v.disabled, role: "STAFF" as const, ...(v.password ? { passwordHash: await bcrypt.hash(v.password, 11) } : {}) };
    const saved = id ? await db.user.update({ where: { id }, data: { ...data, ...(v.password ? { sessionVersion: { increment: 1 } } : {}) } }) : await db.user.create({ data });
    await audit(me, id ? "update" : "create", "Staff", saved.id, `${email} (${role.name})`);
    return { id: saved.id };
  });
}

// ───────────── settings, wording, media ─────────────
export async function saveSettings(group: SettingGroup, values: Record<string, unknown>): Promise<AdminResult> {
  return run(async () => {
    const user = await requirePermission("settings");
    const g = SETTING_GROUPS[group];
    if (!g) throw new Bad("Unknown settings.");
    const out: Record<string, string | number | boolean> = {};
    for (const f of g.fields) {
      const v = values[f.key];
      if (f.type === "bool") out[f.key] = !!v;
      else if (f.type === "number") { const n = Number(v); if (!Number.isInteger(n) || n < 0) throw new Bad("Please check the highlighted fields.", { [f.key]: "Enter a whole number." }); out[f.key] = n; }
      else out[f.key] = String(v ?? "").trim().slice(0, 3000);
    }
    for (const k of ["facebook", "instagram", "tiktok"]) if (out[k] && !String(out[k]).startsWith("https://")) throw new Bad("Please check the highlighted fields.", { [k]: "Paste the full link, starting with https://" });
    if (out.whatsapp && !normalisePhone(String(out.whatsapp))) throw new Bad("Please check the highlighted fields.", { whatsapp: "Enter a Sri Lankan number, for example 94771234567." });
    if (out.whatsapp) out.whatsapp = normalisePhone(String(out.whatsapp))!;
    await db.setting.upsert({ where: { key: group }, create: { key: group, value: out }, update: { value: out } });
    await audit(user, "update", "Settings", group, g.label);
    refresh("settings");
  });
}
export async function saveWording(edits: Record<string, { en: string; si: string }>): Promise<AdminResult> {
  return run(async () => {
    const user = await requirePermission("settings");
    const row = await db.setting.findUnique({ where: { key: "wording" } });
    const all = { ...((row?.value ?? {}) as Record<string, { en?: string; si?: string }>) };
    for (const [k, v] of Object.entries(edits)) {
      if (!(k in DEFAULTS.en)) continue;
      const key = k as keyof typeof DEFAULTS.en, keep: { en?: string; si?: string } = {};
      if (v.en.trim() && v.en !== DEFAULTS.en[key]) keep.en = v.en.trim().slice(0, 1000);
      if (v.si.trim() && v.si !== DEFAULTS.si[key]) keep.si = v.si.trim().slice(0, 1000);
      if (keep.en || keep.si) all[k] = keep; else delete all[k];
    }
    await db.setting.upsert({ where: { key: "wording" }, create: { key: "wording", value: all }, update: { value: all } });
    await audit(user, "update", "Wording", null, Object.keys(edits).join(", ").slice(0, 200));
    refresh("settings");
  });
}

const mediaUser = async () => {
  const user = await currentUser();
  for (const p of ["catalog", "content", "marketing", "settings"] as const) if (user?.adminRole?.permissions.some((x) => x === "*" || x === p)) return requirePermission(p);
  throw new Forbidden("You don't have permission to upload files.");
};
/** Cloudinary takes files straight from the browser, so large videos never pass through the server. */
export async function uploadTicket() {
  await mediaUser();
  return cloudinaryReady() ? signDirectUpload() : null;
}
export async function registerMedia(m: { url: string; key: string; kind: string; width?: number; height?: number }): Promise<AdminResult> {
  return run(async () => {
    await mediaUser();
    if (!m.url.startsWith(`https://res.cloudinary.com/${process.env.CLOUDINARY_CLOUD_NAME}/`)) throw new Bad("Unexpected file address.");
    await db.media.upsert({ where: { url: m.url }, create: { url: m.url, key: String(m.key), kind: m.kind === "video" ? "video" : "image", width: m.width, height: m.height }, update: {} });
  });
}
export async function uploadLocal(form: FormData): Promise<AdminResult & { url?: string }> {
  let url = "";
  const r = await run(async () => {
    await mediaUser();
    const f = form.get("file");
    if (!(f instanceof File)) throw new Bad("Choose a file.");
    let s;
    try { s = await store(Buffer.from(await f.arrayBuffer()), { folder: "media", allow: ["image", "video"], maxMb: 60 }); } catch (e) { throw new Bad((e as Error).message); }
    url = s.url;
    await db.media.create({ data: { url: s.url, key: s.key, kind: s.kind, width: s.width, height: s.height } });
  });
  return { ...r, url };
}
export async function listMedia(kind: "image" | "video", q: string, skip: number) {
  await mediaUser();
  return db.media.findMany({ where: { kind, ...(q ? { OR: [{ alt: { contains: q, mode: "insensitive" } }, { url: { contains: q, mode: "insensitive" } }] } : {}) }, orderBy: { createdAt: "desc" }, take: 40, skip: Math.max(0, skip | 0) });
}
export async function saveMediaAlt(id: string, alt: string): Promise<AdminResult> { return run(async () => { await mediaUser(); await db.media.update({ where: { id }, data: { alt: alt.trim().slice(0, 250) } }); }); }
export async function deleteMedia(id: string): Promise<AdminResult> {
  return run(async () => {
    const user = await requirePermission("catalog");
    const m = await db.media.findUniqueOrThrow({ where: { id } });
    const [a, b, c, d, e, g] = await Promise.all([db.productImage.count({ where: { url: m.url } }), db.category.count({ where: { image: m.url } }), db.banner.count({ where: { image: m.url } }), db.blogPost.count({ where: { OR: [{ cover: m.url }, { contentEn: { contains: m.url } }, { contentSi: { contains: m.url } }] } }), db.product.count({ where: { videoUrl: m.url } }), db.giftOption.count({ where: { image: m.url } })]);
    if (a + b + c + d + e + g) throw new Bad("This file is still used on the website. Remove it there first.");
    await db.media.delete({ where: { id } });
    await removeFile(m.key, m.kind).catch(() => {});
    await audit(user, "delete", "Media", id, m.url);
  });
}
