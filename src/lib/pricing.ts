/** Pure pricing rules. The storefront, checkout and admin all use these, so a price is never worked out twice. */

export type Promo = { id: string; nameEn: string; nameSi: string | null; percent: number; categoryId: string | null; startsAt: string | null; endsAt: string | null };
export type CouponRule = {
  code: string; type: "PERCENT" | "FIXED" | "FREE_DELIVERY"; value: number; minSubtotal: number; maxDiscount: number | null;
  categoryIds: string[] | null; startsAt: Date | string | null; endsAt: Date | string | null; active: boolean; usageLimit: number | null; usedCount: number;
};
export type BundleRule = { id: string; nameEn: string; nameSi: string | null; percent: number; productIds: string[] };
export type ZoneRule = { fee: number; freeOver: number | null };
export type PriceLine = { productId: string; categoryIds: string[]; unit: number; qty: number; gift?: boolean; free?: boolean };

/** A free product costs nothing; its usual price shows struck through. */
export const freeSale = (base: number) => ({ price: 0, was: base > 0 ? base : null, off: 0, promo: null as Promo | null });

export const isLive = (x: { startsAt: Date | string | null; endsAt: Date | string | null }, now = new Date()) =>
  (!x.startsAt || new Date(x.startsAt) <= now) && (!x.endsAt || new Date(x.endsAt) > now);

/** The best single promotion wins; promotions never stack. */
export function salePrice(base: number, compareAt: number | null, categoryIds: string[], promos: Promo[], now = new Date()) {
  let best: Promo | null = null;
  for (const p of promos) {
    if (!isLive(p, now) || (p.categoryId && !categoryIds.includes(p.categoryId))) continue;
    if (!best || p.percent > best.percent) best = p;
  }
  const price = best ? Math.max(0, Math.round(base * (1 - best.percent / 100))) : base;
  const was = Math.max(compareAt ?? 0, base);
  return { price, was: was > price ? was : null, off: was > price ? Math.round((1 - price / was) * 100) : 0, promo: best };
}

export type CouponProblem = "invalid" | "expired" | "used" | "minimum" | "category";
export type Totals = {
  subtotal: number; bundleDiscount: number; bundles: { name: string; nameSi: string | null; amount: number }[];
  couponDiscount: number; couponProblem: CouponProblem | null; deliveryFee: number | null; freeDeliveryGap: number | null; total: number;
};

export function computeTotals(input: {
  lines: PriceLine[]; giftFees?: number; bundles?: BundleRule[]; coupon?: CouponRule | null; zone?: ZoneRule | null; now?: Date;
}): Totals {
  const { lines, giftFees = 0, bundles = [], coupon, zone, now = new Date() } = input;
  const subtotal = lines.reduce((s, l) => s + l.unit * l.qty, 0) + giftFees;

  // Bundles: each unit can count towards one bundle only.
  const left = new Map<string, number>();
  const cheapest = new Map<string, number>();
  for (const l of lines) {
    if (l.gift) continue;
    left.set(l.productId, (left.get(l.productId) ?? 0) + l.qty);
    cheapest.set(l.productId, Math.min(cheapest.get(l.productId) ?? Infinity, l.unit));
  }
  const applied: Totals["bundles"] = [];
  let bundleDiscount = 0;
  for (const b of [...bundles].sort((a, z) => z.percent - a.percent)) {
    if (b.productIds.length < 2) continue;
    const sets = Math.min(...b.productIds.map((id) => left.get(id) ?? 0));
    if (sets < 1) continue;
    b.productIds.forEach((id) => left.set(id, left.get(id)! - sets));
    const amount = Math.floor((b.productIds.reduce((s, id) => s + cheapest.get(id)!, 0) * sets * b.percent) / 100);
    applied.push({ name: b.nameEn, nameSi: b.nameSi, amount });
    bundleDiscount += amount;
  }

  let couponDiscount = 0;
  let couponProblem: CouponProblem | null = null;
  let freeDelivery = false;
  if (coupon) {
    const goods = subtotal - bundleDiscount;
    const eligible = coupon.categoryIds
      ? Math.min(goods, lines.filter((l) => l.categoryIds.some((c) => coupon.categoryIds!.includes(c))).reduce((s, l) => s + l.unit * l.qty, 0))
      : goods;
    if (!coupon.active || (coupon.startsAt && new Date(coupon.startsAt) > now)) couponProblem = "invalid";
    else if (coupon.endsAt && new Date(coupon.endsAt) <= now) couponProblem = "expired";
    else if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) couponProblem = "used";
    else if (subtotal < coupon.minSubtotal) couponProblem = "minimum";
    else if (eligible <= 0) couponProblem = "category";
    else if (coupon.type === "FREE_DELIVERY") freeDelivery = true;
    else {
      const raw = coupon.type === "PERCENT" ? Math.floor((eligible * coupon.value) / 100) : coupon.value;
      couponDiscount = Math.min(raw, eligible, coupon.maxDiscount ?? Infinity);
    }
  }

  const goodsTotal = subtotal - bundleDiscount - couponDiscount;
  let deliveryFee: number | null = null;
  let freeDeliveryGap: number | null = null;
  if (zone) {
    const reached = zone.freeOver !== null && goodsTotal >= zone.freeOver;
    // An order made up only of free pieces is delivered free too.
    const allFree = lines.length > 0 && giftFees === 0 && lines.every((l) => l.free);
    deliveryFee = freeDelivery || reached || allFree ? 0 : zone.fee;
    if (deliveryFee && zone.freeOver !== null) freeDeliveryGap = zone.freeOver - goodsTotal;
  }
  return { subtotal, bundleDiscount, bundles: applied, couponDiscount, couponProblem, deliveryFee, freeDeliveryGap, total: goodsTotal + (deliveryFee ?? 0) };
}
