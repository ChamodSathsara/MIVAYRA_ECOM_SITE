import "server-only";
import { db } from "./db";
import type { Prisma } from "@/generated/prisma/client";
import { computeTotals, salePrice, freeSale, type BundleRule, type CouponRule, type PriceLine, type Promo, type Totals, type ZoneRule } from "@/lib/pricing";
import { withParents } from "./data";

type Tx = Prisma.TransactionClient | typeof db;

const include = {
  items: { orderBy: { id: "asc" as const }, include: { variant: { include: { product: { include: { images: { orderBy: { sortOrder: "asc" as const } }, categories: true } } } } } },
  gifts: { orderBy: { id: "asc" as const }, include: { box: true, wrap: true, card: true } },
};
export const loadCart = (tx: Tx, token: string) => tx.cart.findUnique({ where: { token }, include });
export type RawCart = NonNullable<Awaited<ReturnType<typeof loadCart>>>;

export type CartLine = {
  id: string; variantId: string; productId: string; slug: string; code: string | null; nameEn: string; nameSi: string | null; size: string; color: string; colorSi: string | null; sku: string;
  image: string | null; unit: number; was: number | null; cost: number; qty: number; stock: number; available: boolean; giftId: string | null; categoryIds: string[]; free: boolean;
};
export type CartGiftView = {
  id: string; toName: string | null; message: string | null; fee: number;
  box: { nameEn: string; nameSi: string | null; image: string | null; price: number; maxItems: number };
  wrap: { nameEn: string; nameSi: string | null; price: number } | null; card: { nameEn: string; nameSi: string | null; price: number } | null; ok: boolean;
};
export type CartView = { lines: CartLine[]; gifts: CartGiftView[]; couponCode: string | null; totals: Totals; count: number; problems: boolean; couponMin: number };

export async function couponRule(tx: Tx, code: string | null): Promise<CouponRule | null> {
  if (!code) return null;
  const c = await tx.coupon.findUnique({ where: { code } });
  if (!c) return null;
  const cats = c.categoryId ? await tx.category.findMany({ select: { id: true, parentId: true } }) : [];
  // Lines already carry their parent categories, so the chosen category alone covers its children.
  return { code: c.code, type: c.type, value: c.value, minSubtotal: c.minSubtotal, maxDiscount: c.maxDiscount, categoryIds: c.categoryId ? cats.filter((x) => x.id === c.categoryId).map((x) => x.id) : null, startsAt: c.startsAt, endsAt: c.endsAt, active: c.active, usageLimit: c.usageLimit, usedCount: c.usedCount };
}

/** Reads every price from the database again. Prices sent by a browser are never used. */
export async function priceCart(tx: Tx, cart: RawCart | null, zone: ZoneRule | null = null): Promise<CartView> {
  // One after another: inside a transaction there is a single connection.
  const cats = await tx.category.findMany({ select: { id: true, parentId: true } });
  const promoRows = await tx.promotion.findMany({ where: { active: true } });
  const bundleRows = await tx.bundle.findMany({ where: { active: true }, include: { items: true } });
  const coupon = await couponRule(tx, cart?.couponCode ?? null);
  const promos: Promo[] = promoRows.map((p) => ({ ...p, startsAt: p.startsAt?.toISOString() ?? null, endsAt: p.endsAt?.toISOString() ?? null }));
  const bundles: BundleRule[] = bundleRows.map((b) => ({ id: b.id, nameEn: b.nameEn, nameSi: b.nameSi, percent: b.percent, productIds: b.items.map((i) => i.productId) }));
  const wanted = new Map<string, number>();
  cart?.items.forEach((i) => wanted.set(i.variantId, (wanted.get(i.variantId) ?? 0) + i.qty));

  const lines: CartLine[] = (cart?.items ?? []).map((i) => {
    const v = i.variant, p = v.product;
    const categoryIds = withParents(p.categories.map((c) => c.categoryId), cats);
    const s = p.isFree ? freeSale(v.price ?? p.price) : salePrice(v.price ?? p.price, p.compareAt, categoryIds, promos);
    const sellable = p.status === "ACTIVE" && v.active && p.publishedAt <= new Date();
    return {
      id: i.id, variantId: v.id, productId: p.id, slug: p.slug, code: p.code, nameEn: p.nameEn, nameSi: p.nameSi, size: v.size, color: v.colorName, colorSi: v.colorNameSi, sku: v.sku,
      image: (p.images.find((x) => x.colorName && x.colorName === v.colorName) ?? p.images[0])?.url ?? null,
      unit: s.price, was: s.was, cost: p.cost, qty: i.qty, stock: sellable ? v.stock : 0, available: sellable && v.stock >= wanted.get(v.id)!, giftId: i.giftId, categoryIds, free: p.isFree,
    };
  });
  const gifts: CartGiftView[] = (cart?.gifts ?? []).map((g) => {
    const inside = lines.filter((l) => l.giftId === g.id);
    return {
      id: g.id, toName: g.toName, message: g.message, fee: g.box.price + (g.wrap?.price ?? 0) + (g.card?.price ?? 0),
      box: { nameEn: g.box.nameEn, nameSi: g.box.nameSi, image: g.box.image, price: g.box.price, maxItems: g.box.maxItems },
      wrap: g.wrap && { nameEn: g.wrap.nameEn, nameSi: g.wrap.nameSi, price: g.wrap.price }, card: g.card && { nameEn: g.card.nameEn, nameSi: g.card.nameSi, price: g.card.price },
      ok: g.box.active && (g.wrap?.active ?? true) && (g.card?.active ?? true) && inside.length > 0 && inside.reduce((s, l) => s + l.qty, 0) <= g.box.maxItems,
    };
  });
  const priceLines: PriceLine[] = lines.map((l) => ({ productId: l.productId, categoryIds: l.categoryIds, unit: l.unit, qty: l.qty, gift: !!l.giftId, free: l.free }));
  const totals = computeTotals({ lines: priceLines, giftFees: gifts.reduce((s, g) => s + g.fee, 0), bundles, coupon, zone });
  if (cart?.couponCode && !coupon) totals.couponProblem = "invalid";
  return {
    lines, gifts, couponCode: cart?.couponCode ?? null, totals, couponMin: coupon?.minSubtotal ?? 0,
    count: lines.filter((l) => !l.giftId).reduce((s, l) => s + l.qty, 0) + gifts.length,
    problems: lines.some((l) => !l.available) || gifts.some((g) => !g.ok),
  };
}
/** What the browser is allowed to see: everything except our cost price. */
export const publicCart = (c: CartView) => ({ ...c, lines: c.lines.map(({ cost: _cost, categoryIds: _c, ...l }) => l) });
export type PublicCart = ReturnType<typeof publicCart>;
