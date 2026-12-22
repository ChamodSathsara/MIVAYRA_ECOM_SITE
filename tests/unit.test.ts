import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { computeTotals, salePrice, type CouponRule, type Promo } from "@/lib/pricing";
import { recommendSize } from "@/lib/sizing";
import { findGifts } from "@/lib/gift-finder";
import { nearly, searchScore } from "@/lib/search";
import { checkoutHash, verifyNotify } from "@/lib/payhere";
import { seoChecklist } from "@/lib/seo-score";
import { normalisePhone, slugify } from "@/lib/utils";
import { cleanHtml } from "@/server/sanitize";
import { sniff } from "@/server/storage";
import en from "@/i18n/en";
import si from "@/i18n/si";

const promo = (p: Partial<Promo>): Promo => ({ id: "p", nameEn: "Sale", nameSi: null, percent: 10, categoryId: null, startsAt: null, endsAt: null, ...p });
const coupon = (c: Partial<CouponRule>): CouponRule => ({ code: "X", type: "PERCENT", value: 10, minSubtotal: 0, maxDiscount: null, categoryIds: null, startsAt: null, endsAt: null, active: true, usageLimit: null, usedCount: 0, ...c });
const line = (productId: string, unit: number, qty = 1, categoryIds = ["c"], gift = false) => ({ productId, unit, qty, categoryIds, gift });

describe("sale prices", () => {
  it("uses the biggest promotion that applies and never stacks", () => {
    expect(salePrice(1000, null, ["a"], [promo({ percent: 10 }), promo({ percent: 25, categoryId: "a" }), promo({ percent: 50, categoryId: "b" })])).toMatchObject({ price: 750, was: 1000, off: 25 });
  });
  it("ignores promotions that haven't started or are over", () => {
    expect(salePrice(1000, null, [], [promo({ startsAt: "2999-01-01" }), promo({ endsAt: "2000-01-01" })])).toMatchObject({ price: 1000, was: null, off: 0 });
  });
});

describe("totals", () => {
  const zone = { fee: 400, freeOver: 10000 };
  it("adds goods, gift fees and delivery", () => expect(computeTotals({ lines: [line("a", 2000, 2)], giftFees: 950, zone })).toMatchObject({ subtotal: 4950, deliveryFee: 400, total: 5350, freeDeliveryGap: 5050 }));
  it("makes delivery free from the threshold, measured after discounts", () => {
    expect(computeTotals({ lines: [line("a", 10000)], zone }).deliveryFee).toBe(0);
    expect(computeTotals({ lines: [line("a", 10000)], zone, coupon: coupon({}) }).deliveryFee).toBe(400);
  });
  it("takes a bundle discount once per complete set, and not on gift box contents", () => {
    const bundles = [{ id: "b", nameEn: "Pair", nameSi: null, percent: 10, productIds: ["a", "b"] }];
    expect(computeTotals({ lines: [line("a", 1000, 3), line("b", 3000, 2)], bundles }).bundleDiscount).toBe(800);
    expect(computeTotals({ lines: [line("a", 1000), line("b", 3000, 1, ["c"], true)], bundles }).bundleDiscount).toBe(0);
  });
  it("applies coupon limits", () => {
    const l = [line("a", 5000, 1, ["lace"]), line("b", 5000, 1, ["satin"])];
    expect(computeTotals({ lines: l, coupon: coupon({ maxDiscount: 600 }) }).couponDiscount).toBe(600);
    expect(computeTotals({ lines: l, coupon: coupon({ categoryIds: ["lace"] }) }).couponDiscount).toBe(500);
    expect(computeTotals({ lines: l, coupon: coupon({ type: "FIXED", value: 99999 }) }).total).toBe(0);
    expect(computeTotals({ lines: l, coupon: coupon({ minSubtotal: 20000 }) }).couponProblem).toBe("minimum");
    expect(computeTotals({ lines: l, coupon: coupon({ endsAt: "2000-01-01" }) }).couponProblem).toBe("expired");
    expect(computeTotals({ lines: l, coupon: coupon({ usageLimit: 1, usedCount: 1 }) }).couponProblem).toBe("used");
    expect(computeTotals({ lines: l, coupon: coupon({ categoryIds: ["none"] }) }).couponProblem).toBe("category");
    expect(computeTotals({ lines: [line("a", 1000)], zone, coupon: coupon({ type: "FREE_DELIVERY" }) }).deliveryFee).toBe(0);
  });
});

describe("size recommendation", () => {
  const r = (size: string, b: number, w: number, h: number) => ({ size, bustMin: b, bustMax: b + 5, waistMin: w, waistMax: w + 5, hipMin: h, hipMax: h + 5 });
  const rows = [r("S", 80, 62, 86), r("M", 86, 68, 92), r("L", 92, 74, 98)];
  it("matches a clear size", () => expect(recommendSize(rows, { bust: 88, waist: 70, hip: 94 })).toMatchObject({ size: "M", exact: true, alternative: null }));
  it("goes by the largest measurement and offers a closer fit", () => expect(recommendSize(rows, { bust: 83, waist: 64, hip: 100 })).toMatchObject({ size: "L", alternative: "M", exact: false }));
  it("handles gaps between rows", () => expect(recommendSize(rows, { bust: 85.5 })?.size).toBe("M"));
  it("doesn't guess outside the chart", () => { expect(recommendSize(rows, { bust: 130 })).toBeNull(); expect(recommendSize(rows, { bust: 40 })).toBeNull(); expect(recommendSize(rows, {})).toBeNull(); });
});

describe("gift finder and search", () => {
  const g = (id: string, tags: string[], price: number, inStock = true) => ({ id, tags, price, inStock, soldCount: 0, ratingAvg: 0 });
  it("ranks by matching tags inside the budget and skips sold-out pieces", () => {
    const res = findGifts([g("both", ["bridal", "lace"], 5000), g("one", ["bridal"], 4000), g("dear", ["bridal", "lace"], 9000), g("gone", ["bridal", "lace"], 100, false), g("none", ["x"], 100)], [{ labelEn: "", tags: "bridal, lace" }, { labelEn: "", maxPrice: 6000 }]);
    expect(res.map((x) => x.id)).toEqual(["both", "one"]);
  });
  const item = { nameEn: "Satin Nightdress", nameSi: "සැටින් රාත්‍රී ඇඳුම", shortEn: "", shortSi: "", tags: ["romantic"], keywords: [], categoryNames: ["Nightdresses"], skus: ["MV08-BUR-M"] };
  it("finds by name, typo, Sinhala and item code", () => { for (const q of ["satin", "satn", "nightdres", "සැටින්", "mv08-bur"]) expect(searchScore(item, q), q).toBeGreaterThan(0); expect(searchScore(item, "satin perfume")).toBe(0); });
  it("allows one typo at most", () => { expect(nearly("satin", "satni")).toBe(false); expect(nearly("robes", "robe")).toBe(true); });
});

describe("PayHere", () => {
  const md5 = (s: string) => createHash("md5").update(s).digest("hex").toUpperCase();
  it("signs with two decimals", () => expect(checkoutHash("1", "o", 1500, "LKR", "s")).toBe(md5("1" + "o" + "1500.00" + "LKR" + md5("s"))));
  it("accepts a correct signature and rejects a changed amount", () => {
    const f: Record<string, string> = { merchant_id: "1", order_id: "o", payhere_amount: "1500.00", payhere_currency: "LKR", status_code: "2" };
    f.md5sig = md5("1o1500.00LKR2" + md5("s"));
    expect(verifyNotify(f, "s")).toBe(true); expect(verifyNotify({ ...f, payhere_amount: "1.00" }, "s")).toBe(false); expect(verifyNotify({ ...f, md5sig: "" }, "s")).toBe(false);
  });
});

describe("content safety and helpers", () => {
  it("removes scripts and unsafe links from rich text", () => { const h = cleanHtml('<p onclick="x()">Hi<script>alert(1)</script><a href="javascript:alert(1)">x</a><img src="/a.jpg" onerror="x()"></p>'); expect(h).not.toMatch(/script|onclick|onerror/); expect(h).toContain('src="/a.jpg"'); });
  it("identifies files by their contents", () => { expect(sniff(Buffer.from("<svg onload=alert(1)>"))).toBeNull(); expect(sniff(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))?.mime).toBe("image/jpeg"); });
  it("normalises Sri Lankan numbers", () => { for (const p of ["077 123 4567", "+94 77 123 4567", "94771234567", "771234567"]) expect(normalisePhone(p)).toBe("94771234567"); expect(normalisePhone("12345")).toBeNull(); });
  it("makes clean slugs", () => expect(slugify("  Rosé & Noir – 50ml! ")).toBe("rose-and-noir-50ml"));
  it("scores SEO", () => { const c = seoChecklist({ seo: { titleEn: "Satin robes in Sri Lanka | MIVAYRA", keywords: "satin robes" }, name: "Robes", slug: "robes" }); expect(c.find((x) => x.label.includes("Keyword is in the title"))?.ok).toBe(true); });
  it("has the same placeholders in both languages", () => { const v = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(); for (const k of Object.keys(en) as (keyof typeof en)[]) expect(v(si[k]), k).toBe(v(en[k])); });
});
