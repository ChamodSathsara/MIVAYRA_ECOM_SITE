import { randomBytes } from "node:crypto";
import { db } from "./db";
import { loadCart, priceCart, type CartView } from "./cart";
import type { OrderStatus, PaymentMethod, Prisma } from "@/generated/prisma/client";

export class OrderError extends Error {
  constructor(public code: "empty" | "stock" | "coupon" | "changed" | "zone" | "payment" | "state", message: string, public detail?: string) { super(message); }
}
type Tx = Prisma.TransactionClient;
const TX = { timeout: 20_000, maxWait: 10_000 };

export type OrderDetails = {
  name: string; phone: string; email: string | null; line1: string; line2: string | null; city: string; district: string;
  surprise: boolean; recipientName: string | null; recipientPhone: string | null; deliveryDate: Date | null; note: string | null;
};

export const zoneFor = (tx: Tx | typeof db, district: string) => tx.deliveryZone.findFirst({ where: { active: true, districts: { has: district } }, orderBy: { sortOrder: "asc" } });

/** Takes stock only if enough is left; the check and the update are one statement, so two buyers can't both get the last piece. */
export async function takeStock(tx: Tx, needs: Map<string, { qty: number; name: string }>, ref: string, by: string | null) {
  for (const [variantId, n] of [...needs].sort(([a], [b]) => a.localeCompare(b))) {
    const { count } = await tx.variant.updateMany({ where: { id: variantId, stock: { gte: n.qty } }, data: { stock: { decrement: n.qty } } });
    if (!count) throw new OrderError("stock", `Not enough stock for ${n.name}`, n.name);
    await tx.stockMovement.create({ data: { variantId, delta: -n.qty, reason: "Sale", ref, by } });
  }
}

async function writeOrder(tx: Tx, cart: CartView, d: OrderDetails, o: { userId: string | null; method: PaymentMethod; source: string; locale: string; by: string | null; expectedTotal?: number }) {
  const t = cart.totals;
  if (!cart.lines.length) throw new OrderError("empty", "The bag is empty.");
  const short = cart.lines.find((l) => !l.available);
  if (short) throw new OrderError("stock", `Not enough stock for ${short.nameEn}`, o.locale === "si" ? short.nameSi ?? short.nameEn : short.nameEn);
  if (cart.gifts.some((g) => !g.ok)) throw new OrderError("changed", "A gift box option is no longer available.");
  if (t.couponProblem) throw new OrderError("coupon", t.couponProblem);
  if (o.expectedTotal !== undefined && o.expectedTotal !== t.total) throw new OrderError("changed", "The total has changed.");

  if (cart.couponCode) {
    const c = await tx.coupon.findUniqueOrThrow({ where: { code: cart.couponCode } });
    if (c.perCustomer) {
      const used = await tx.order.count({ where: { couponCode: c.code, status: { not: "CANCELLED" }, OR: [{ phone: d.phone }, ...(o.userId ? [{ userId: o.userId }] : []), ...(d.email ? [{ email: d.email }] : [])] } });
      if (used >= c.perCustomer) throw new OrderError("coupon", "used");
    }
    const { count } = await tx.coupon.updateMany({ where: { id: c.id, ...(c.usageLimit !== null ? { usedCount: { lt: c.usageLimit } } : {}) }, data: { usedCount: { increment: 1 } } });
    if (!count) throw new OrderError("coupon", "used");
  }

  const order = await tx.order.create({
    data: {
      ...d, token: randomBytes(18).toString("base64url"), userId: o.userId, source: o.source, locale: o.locale, paymentMethod: o.method,
      paymentStatus: t.total === 0 ? "PAID" : undefined, subtotal: t.subtotal, bundleDiscount: t.bundleDiscount, couponDiscount: t.couponDiscount, couponCode: cart.couponCode, deliveryFee: t.deliveryFee!, total: t.total,
      items: {
        create: [
          ...cart.lines.map((l) => ({
            variantId: l.variantId, productId: l.productId, name: l.nameEn, variantLabel: [l.color, l.size].filter(Boolean).join(", "), sku: l.sku, image: l.image,
            unitPrice: l.unit, unitCost: l.cost, qty: l.qty, giftKey: l.giftId,
          })),
          ...cart.gifts.map((g) => ({
            name: `Gift box: ${g.box.nameEn}`, variantLabel: [g.wrap?.nameEn, g.card?.nameEn].filter(Boolean).join(", ") || null, image: g.box.image, unitPrice: g.fee, qty: 1, giftKey: g.id,
            gift: { box: g.box.nameEn, wrap: g.wrap?.nameEn ?? null, card: g.card?.nameEn ?? null, toName: g.toName, message: g.message },
          })),
        ],
      },
      events: { create: { status: "PENDING", by: o.by } },
    },
  });
  const needs = new Map<string, { qty: number; name: string }>();
  for (const l of cart.lines) needs.set(l.variantId, { qty: (needs.get(l.variantId)?.qty ?? 0) + l.qty, name: l.nameEn });
  await takeStock(tx, needs, String(order.seq), o.by);
  const sold = new Map<string, number>();
  for (const l of cart.lines) sold.set(l.productId, (sold.get(l.productId) ?? 0) + l.qty);
  for (const [id, qty] of [...sold].sort(([a], [b]) => a.localeCompare(b))) await tx.product.update({ where: { id }, data: { soldCount: { increment: qty } } });
  return order;
}

export async function placeOrder(token: string, d: OrderDetails, o: { userId: string | null; method: PaymentMethod; locale: string; expectedTotal: number; codMax: number }) {
  return db.$transaction(async (tx) => {
    // Lock the bag so that a double tap can't create two orders.
    await tx.$queryRaw`SELECT "id" FROM "Cart" WHERE "token" = ${token} FOR UPDATE`;
    const raw = await loadCart(tx, token);
    if (!raw?.items.length) throw new OrderError("empty", "The bag is empty.");
    const zone = await zoneFor(tx, d.district);
    if (!zone) throw new OrderError("zone", "We don't deliver to this district yet.");
    const cart = await priceCart(tx, raw, zone);
    if (cart.totals.total > 0 && o.method === "COD" && (!zone.codAvailable || (o.codMax > 0 && cart.totals.total > o.codMax))) throw new OrderError("payment", "Cash on delivery isn't available for this order.");
    const order = await writeOrder(tx, cart, d, { ...o, source: "WEB", by: null });
    await tx.cartItem.deleteMany({ where: { cartId: raw.id } });
    await tx.cartGift.deleteMany({ where: { cartId: raw.id } });
    await tx.cart.update({ where: { id: raw.id }, data: { couponCode: null } });
    return order;
  }, TX);
}

/** Orders taken by staff over WhatsApp or phone. Uses a throwaway bag so that pricing and stock rules are identical. */
export async function placeStaffOrder(items: { variantId: string; qty: number }[], d: OrderDetails, o: { method: PaymentMethod; source: string; couponCode: string | null; by: string }) {
  return db.$transaction(async (tx) => {
    const cartRow = await tx.cart.create({ data: { token: `staff-${randomBytes(12).toString("hex")}`, couponCode: o.couponCode, items: { create: items } } });
    const zone = await zoneFor(tx, d.district);
    if (!zone) throw new OrderError("zone", "No active delivery zone covers this district.");
    const cart = await priceCart(tx, await loadCart(tx, cartRow.token), zone);
    const order = await writeOrder(tx, cart, d, { userId: null, method: o.method, source: o.source, locale: "en", by: o.by });
    await tx.cart.delete({ where: { id: cartRow.id } });
    return order;
  }, TX);
}

export const NEXT_STATUS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"], CONFIRMED: ["PACKED", "CANCELLED"], PACKED: ["SHIPPED", "CANCELLED"], SHIPPED: ["DELIVERED", "CANCELLED"], DELIVERED: [], CANCELLED: [], RETURNED: [],
};

export async function changeStatus(orderId: string, to: OrderStatus, o: { by: string | null; note?: string | null; onlyFrom?: OrderStatus[] }) {
  return db.$transaction(async (tx) => {
    const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true } });
    if (!NEXT_STATUS[order.status].includes(to) || (o.onlyFrom && !o.onlyFrom.includes(order.status))) throw new OrderError("state", `An order that is ${order.status.toLowerCase()} can't be changed to ${to.toLowerCase()}.`);
    const { count } = await tx.order.updateMany({ where: { id: orderId, status: order.status }, data: { status: to, ...(to === "DELIVERED" ? { deliveredAt: new Date() } : {}) } });
    if (!count) throw new OrderError("state", "Someone else has just updated this order. Reload the page.");
    await tx.orderEvent.create({ data: { orderId, status: to, note: o.note || null, by: o.by } });

    if (to === "CANCELLED") {
      for (const i of order.items) {
        if (!i.variantId) continue;
        await tx.variant.update({ where: { id: i.variantId }, data: { stock: { increment: i.qty } } });
        await tx.stockMovement.create({ data: { variantId: i.variantId, delta: i.qty, reason: "Order cancelled", ref: String(order.seq), by: o.by } });
        if (i.productId) await tx.product.updateMany({ where: { id: i.productId }, data: { soldCount: { decrement: i.qty } } });
      }
      if (order.couponCode) await tx.coupon.updateMany({ where: { code: order.couponCode, usedCount: { gt: 0 } }, data: { usedCount: { decrement: 1 } } });
    }
    if (to === "DELIVERED" && order.paymentMethod === "COD" && order.paymentStatus === "UNPAID") {
      await tx.payment.create({ data: { orderId, method: "COD", amount: order.total, status: "PAID", reference: `COD-${order.seq}` } });
      await tx.order.update({ where: { id: orderId }, data: { paymentStatus: "PAID" } });
    }
    return order;
  }, TX);
}

export async function markPaid(orderId: string, p: { method: PaymentMethod; amount: number; reference: string | null; by: string | null; raw?: Prisma.InputJsonValue }) {
  return db.$transaction(async (tx) => {
    const order = await tx.order.findUniqueOrThrow({ where: { id: orderId } });
    if (!["UNPAID", "REVIEW", "FAILED"].includes(order.paymentStatus)) return order;
    const pending = await tx.payment.findFirst({ where: { orderId, status: "REVIEW" } });
    const data = { method: p.method, amount: p.amount, status: "PAID" as const, reference: p.reference, raw: p.raw };
    if (pending) await tx.payment.update({ where: { id: pending.id }, data });
    else await tx.payment.create({ data: { orderId, ...data } });
    await tx.orderEvent.create({ data: { orderId, status: "PAID", by: p.by, note: order.status === "CANCELLED" ? "Paid after the order was cancelled. A refund is needed." : null, public: order.status !== "CANCELLED" } });
    await tx.order.update({ where: { id: orderId }, data: { paymentStatus: "PAID" } });
    return order;
  }, TX);
}

export async function refundOrder(orderId: string, r: { amount: number; method: string; reference: string | null; reason: string | null; by: string }) {
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${orderId} FOR UPDATE`;
    const o = await tx.order.findUniqueOrThrow({ where: { id: orderId } });
    if (!["PAID", "PARTIALLY_REFUNDED"].includes(o.paymentStatus)) throw new OrderError("state", "Only paid orders can be refunded.");
    if (r.amount <= 0 || o.refunded + r.amount > o.total) throw new OrderError("state", `You can refund up to Rs. ${(o.total - o.refunded).toLocaleString("en-LK")}.`);
    await tx.refund.create({ data: { orderId, ...r } });
    const refunded = o.refunded + r.amount;
    await tx.order.update({ where: { id: orderId }, data: { refunded, paymentStatus: refunded === o.total ? "REFUNDED" : "PARTIALLY_REFUNDED" } });
    await tx.orderEvent.create({ data: { orderId, status: "REFUND", note: `Rs. ${r.amount.toLocaleString("en-LK")}`, by: r.by } });
  }, TX);
}

/** Books returned pieces in. `restock` is off for pieces that can't be sold again, which is common for intimate wear. */
export async function receiveReturn(returnId: string, restock: boolean, by: string) {
  return db.$transaction(async (tx) => {
    const { count } = await tx.returnRequest.updateMany({ where: { id: returnId, status: "APPROVED" }, data: { status: "RECEIVED" } });
    if (!count) throw new OrderError("state", "Approve the return before receiving it.");
    const r = await tx.returnRequest.findUniqueOrThrow({ where: { id: returnId }, include: { order: { include: { items: true } } } });
    for (const x of r.items as { orderItemId: string; qty: number }[]) {
      const item = r.order.items.find((i) => i.id === x.orderItemId);
      if (!item) continue;
      const qty = Math.min(x.qty, item.qty - item.returnedQty);
      if (qty < 1) continue;
      item.returnedQty += qty;
      await tx.orderItem.update({ where: { id: item.id }, data: { returnedQty: item.returnedQty } });
      if (item.variantId) {
        if (restock) await tx.variant.update({ where: { id: item.variantId }, data: { stock: { increment: qty } } });
        await tx.stockMovement.create({ data: { variantId: item.variantId, delta: restock ? qty : 0, reason: restock ? "Return, back in stock" : "Return, not resaleable", ref: String(r.order.seq), by } });
      }
    }
    const goods = r.order.items.filter((i) => i.variantId || i.productId);
    if (goods.every((i) => i.returnedQty >= i.qty)) await tx.order.update({ where: { id: r.orderId }, data: { status: "RETURNED" } });
    await tx.orderEvent.create({ data: { orderId: r.orderId, status: "RETURN_RECEIVED", by } });
    return r;
  }, TX);
}

/** Cancels card orders nobody paid for, so their stock goes back on sale. */
export async function releaseUnpaid(holdHours: number) {
  if (holdHours <= 0) return 0;
  const stale = await db.order.findMany({ where: { paymentMethod: "PAYHERE", status: "PENDING", paymentStatus: { in: ["UNPAID", "FAILED"] }, createdAt: { lt: new Date(Date.now() - holdHours * 3_600_000) } }, select: { id: true } });
  let n = 0;
  for (const o of stale) await changeStatus(o.id, "CANCELLED", { by: "system", note: "Payment wasn't completed in time." }).then(() => n++, () => {});
  return n;
}
