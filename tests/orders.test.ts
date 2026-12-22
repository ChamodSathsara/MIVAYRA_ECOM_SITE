/** Runs against a real database. Set TEST_DATABASE_URL to a throwaway one: its data is wiped. */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

const url = process.env.TEST_DATABASE_URL;
if (url) process.env.DATABASE_URL = url;

describe.skipIf(!url)("orders and stock", async () => {
  const { db } = await import("@/server/db");
  const o = await import("@/server/orders");
  const { loadCart, priceCart } = await import("@/server/cart");
  const { rateLimit } = await import("@/server/rate-limit");
  const { moveAddress } = await import("@/server/slugs");
  const { summary } = await import("@/server/reports");
  const { colomboDay } = await import("@/lib/utils");
  const d = { name: "Test", phone: "94771234567", email: null, line1: "1 Road", line2: null, city: "Colombo", district: "Colombo", surprise: false, recipientName: null, recipientPhone: null, deliveryDate: null, note: null };
  let variantId = "", productId = "";
  const cart = async (qty: number, coupon?: string) => { const token = crypto.randomUUID(); await db.cart.create({ data: { token, couponCode: coupon, items: { create: { variantId, qty } } } }); return token; };
  const place = async (token: string, over: object = {}) => { const v = await priceCart(db, await loadCart(db, token), { fee: 350, freeOver: null }); return o.placeOrder(token, d, { userId: null, method: "COD", locale: "en", expectedTotal: v.totals.total, codMax: 0, ...over }); };
  const stock = async () => (await db.variant.findUniqueOrThrow({ where: { id: variantId } })).stock;

  beforeAll(() => { if (!/test/i.test(new URL(url!).pathname)) throw new Error("TEST_DATABASE_URL must name a database with 'test' in it, because its data is deleted."); });
  beforeEach(async () => {
    await db.$executeRawUnsafe(`TRUNCATE "Order", "Cart", "Product", "Coupon", "DeliveryZone", "RateLimit", "Redirect", "Expense", "Promotion", "Bundle" CASCADE`);
    await db.deliveryZone.create({ data: { name: "All", districts: ["Colombo"], fee: 350 } });
    const p = await db.product.create({ data: { slug: "robe", nameEn: "Robe", status: "ACTIVE", price: 5000, cost: 2000, variants: { create: { sku: "R-M", size: "M", stock: 5 } } }, include: { variants: true } });
    productId = p.id; variantId = p.variants[0].id;
  });
  afterAll(() => db.$disconnect());

  it("takes stock, saves the price and cost, and empties the bag", async () => {
    const token = await cart(2), order = await place(token);
    expect(order).toMatchObject({ subtotal: 10000, deliveryFee: 350, total: 10350 });
    expect(await stock()).toBe(3);
    expect((await loadCart(db, token))!.items).toHaveLength(0);
    expect(await db.orderItem.findFirst({ where: { orderId: order.id } })).toMatchObject({ unitPrice: 5000, unitCost: 2000 });
  });
  it("never oversells when buyers race for the last pieces", async () => {
    const tokens = await Promise.all(Array.from({ length: 6 }, () => cart(2)));
    const r = await Promise.allSettled(tokens.map((t) => place(t)));
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(2);
    expect(await stock()).toBe(1);
  });
  it("makes one order from a double tap", async () => {
    const token = await cart(1), r = await Promise.allSettled([place(token), place(token)]);
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    expect(await db.order.count()).toBe(1);
  });
  it("refuses an order whose total changed since the customer saw it", async () => {
    const token = await cart(1);
    await db.product.update({ where: { id: productId }, data: { price: 6000 } });
    await expect(place(token, { expectedTotal: 5350 })).rejects.toMatchObject({ code: "changed" });
    expect(await stock()).toBe(5);
  });
  it("enforces cash limits and unserved districts", async () => {
    await expect(place(await cart(1), { codMax: 1000 })).rejects.toMatchObject({ code: "payment" });
    await expect(o.placeOrder(await cart(1), { ...d, district: "Jaffna" }, { userId: null, method: "COD", locale: "en", expectedTotal: 5350, codMax: 0 })).rejects.toMatchObject({ code: "zone" });
  });
  it("keeps coupon limits under pressure and gives the use back on cancel", async () => {
    await db.coupon.create({ data: { code: "ONE", value: 10, usageLimit: 1 } });
    const r = await Promise.allSettled([await cart(1, "ONE"), await cart(1, "ONE")].map((t) => place(t)));
    const ok = r.filter((x) => x.status === "fulfilled");
    expect(ok).toHaveLength(1);
    await o.changeStatus((ok[0] as PromiseFulfilledResult<{ id: string }>).value.id, "CANCELLED", { by: null });
    expect((await db.coupon.findFirstOrThrow()).usedCount).toBe(0);
    expect(await stock()).toBe(5);
  });
  it("limits a coupon per customer", async () => {
    await db.coupon.create({ data: { code: "WELCOME", value: 10, perCustomer: 1 } });
    await place(await cart(1, "WELCOME"));
    await expect(place(await cart(1, "WELCOME"))).rejects.toMatchObject({ code: "coupon" });
  });
  it("restores stock once, even if an order is cancelled twice", async () => {
    const order = await place(await cart(2));
    await Promise.allSettled([o.changeStatus(order.id, "CANCELLED", { by: null }), o.changeStatus(order.id, "CANCELLED", { by: null })]);
    expect(await stock()).toBe(5);
  });
  it("follows the order steps, marks cash as paid on delivery, and reports profit", async () => {
    const order = await place(await cart(1));
    await expect(o.changeStatus(order.id, "DELIVERED", { by: null })).rejects.toMatchObject({ code: "state" });
    for (const s of ["CONFIRMED", "PACKED", "SHIPPED", "DELIVERED"] as const) await o.changeStatus(order.id, s, { by: null });
    expect((await db.order.findUniqueOrThrow({ where: { id: order.id } })).paymentStatus).toBe("PAID");
    await o.refundOrder(order.id, { amount: 1000, method: "Cash", reference: null, reason: null, by: "t" });
    await expect(o.refundOrder(order.id, { amount: 5000, method: "Cash", reference: null, reason: null, by: "t" })).rejects.toMatchObject({ code: "state" });
    await db.expense.create({ data: { category: "Packaging", amount: 200 } });
    const day = colomboDay();
    expect(await summary({ from: day, to: day })).toMatchObject({ sales: 5350, refunded: 1000, cost: 2000, gross: 2350, expenses: 200, net: 2150 });
  });
  it("books returns in, with or without restocking", async () => {
    const order = await place(await cart(2)), item = await db.orderItem.findFirstOrThrow({ where: { orderId: order.id } });
    const make = (qty: number) => db.returnRequest.create({ data: { orderId: order.id, reason: "x", status: "APPROVED", items: [{ orderItemId: item.id, qty }] } });
    await o.receiveReturn((await make(1)).id, true, "t"); expect(await stock()).toBe(4);
    await o.receiveReturn((await make(5)).id, false, "t"); expect(await stock()).toBe(4);
    expect(await db.orderItem.findUnique({ where: { id: item.id } })).toMatchObject({ returnedQty: 2 });
    expect((await db.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("RETURNED");
  });
  it("treats a repeated payment notice as one payment", async () => {
    const order = await place(await cart(1), { method: "PAYHERE" });
    const pay = () => o.markPaid(order.id, { method: "PAYHERE", amount: order.total, reference: "P1", by: null });
    await pay(); await pay();
    expect(await db.payment.count()).toBe(1);
  });
  it("frees stock held by unpaid card orders", async () => {
    const order = await place(await cart(2), { method: "PAYHERE" });
    await db.order.update({ where: { id: order.id }, data: { createdAt: new Date(Date.now() - 2 * 3_600_000) } });
    expect(await o.releaseUnpaid(1)).toBe(1); expect(await stock()).toBe(5);
  });
  it("counts rate limits and keeps redirects free of chains", async () => {
    const r: boolean[] = []; for (let i = 0; i < 4; i++) r.push(await rateLimit("k", 3, 60));
    expect(r).toEqual([true, true, true, false]);
    await db.$transaction((tx) => moveAddress(tx, "/product/a", "/product/b"));
    await db.$transaction((tx) => moveAddress(tx, "/product/b", "/product/c"));
    expect((await db.redirect.findMany({ orderBy: { fromPath: "asc" } })).map((x) => [x.fromPath, x.toPath])).toEqual([["/product/a", "/product/c"], ["/product/b", "/product/c"]]);
    await db.$transaction((tx) => moveAddress(tx, "/product/c", "/product/a"));
    expect((await db.redirect.findMany({ orderBy: { fromPath: "asc" } })).map((x) => [x.fromPath, x.toPath])).toEqual([["/product/b", "/product/a"], ["/product/c", "/product/a"]]);
  });
});
