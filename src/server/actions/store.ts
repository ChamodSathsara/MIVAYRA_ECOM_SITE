"use server";
import { z } from "zod";
import { AuthError } from "next-auth";
import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { db } from "../db";
import { currentUser, signIn, signOut } from "../auth";
import { rateLimit } from "../rate-limit";
import { adoptGuest, clientIp, ensureToken, readToken } from "../visitor";
import { loadCart, priceCart, publicCart } from "../cart";
import { changeStatus, OrderError, placeOrder, zoneFor } from "../orders";
import { getProduct, getSettings, refresh } from "../data";
import { recountReviews } from "../reviews";
import { store } from "../storage";
import { mailReady, sendMail, sendWelcome } from "../mail";
import { SITE_URL } from "../seo";
import { payhereReady } from "@/lib/payhere";
import { DISTRICTS, money, normalisePhone } from "@/lib/utils";
import type { MessageKey } from "@/i18n/en";

export type Fail = { ok: false; error: MessageKey; vars?: Record<string, string | number>; fields?: Record<string, MessageKey> };
export type Result<X = object> = ({ ok: true } & X) | Fail;
const fail = (error: MessageKey, extra: Partial<Fail> = {}): Fail => ({ ok: false, error, ...extra });
const id = z.string().min(1).max(60);
const allowed = async (name: string, n: number, sec: number) => rateLimit(`${name}:${await clientIp()}`, n, sec);

/** Turns zod issues into { field: messageKey }. Schemas below use message keys as their messages. */
const problems = (e: z.ZodError): Fail =>
  fail("error.check", { fields: Object.fromEntries(e.issues.map((i) => [i.path.join("."), (i.message.includes(".") ? i.message : "error.required") as MessageKey])) });

// ───── bag ─────
const MAX_QTY = 20;
async function bag() {
  const token = await ensureToken();
  return db.cart.upsert({ where: { token }, create: { token }, update: {} });
}
const inBag = async (cartId: string, variantId: string, exceptItem?: string) =>
  (await db.cartItem.aggregate({ where: { cartId, variantId, ...(exceptItem ? { id: { not: exceptItem } } : {}) }, _sum: { qty: true } }))._sum.qty ?? 0;

export async function addToCart(variantId: string, qty: number): Promise<Result<{ count: number }>> {
  const p = z.object({ variantId: id, qty: z.number().int().min(1).max(MAX_QTY) }).safeParse({ variantId, qty });
  if (!p.success) return fail("error.generic");
  const v = await db.variant.findFirst({ where: { id: variantId, active: true, product: { status: "ACTIVE" } } });
  if (!v || v.stock < 1) return fail("product.soldOut");
  const cart = await bag();
  if ((await inBag(cart.id, variantId)) + qty > v.stock) return fail("cart.stockChanged", { vars: { n: v.stock } });
  const line = await db.cartItem.findFirst({ where: { cartId: cart.id, variantId, giftId: null } });
  if (line) await db.cartItem.update({ where: { id: line.id }, data: { qty: { increment: qty } } });
  else await db.cartItem.create({ data: { cartId: cart.id, variantId, qty } });
  return { ok: true, count: await cartCount() };
}
export async function cartCount() {
  const token = await readToken();
  if (!token) return 0;
  const cart = await db.cart.findUnique({ where: { token }, select: { items: { where: { giftId: null }, select: { qty: true } }, _count: { select: { gifts: true } } } });
  return cart ? cart.items.reduce((s, i) => s + i.qty, 0) + cart._count.gifts : 0;
}
export async function getCart(district?: string) {
  const token = await readToken();
  const zone = district && (DISTRICTS as readonly string[]).includes(district) ? await zoneFor(db, district) : null;
  return publicCart(await priceCart(db, token ? await loadCart(db, token) : null, zone));
}
export async function setQty(itemId: string, qty: number): Promise<Result> {
  const token = await readToken();
  const line = token ? await db.cartItem.findFirst({ where: { id: String(itemId), cart: { token } }, include: { variant: true } }) : null;
  if (!line || !Number.isInteger(qty) || qty > MAX_QTY) return fail("error.generic");
  if (qty < 1) {
    await db.cartItem.delete({ where: { id: line.id } });
    return { ok: true };
  }
  if (qty > line.qty && (await inBag(line.cartId, line.variantId, line.id)) + qty > line.variant.stock) return fail("cart.stockChanged", { vars: { n: line.variant.stock } });
  await db.cartItem.update({ where: { id: line.id }, data: { qty } });
  return { ok: true };
}
export async function removeGift(giftId: string): Promise<Result> {
  const token = await readToken();
  if (token) await db.cartGift.deleteMany({ where: { id: String(giftId), cart: { token } } });
  return { ok: true };
}
export async function applyCoupon(code: string): Promise<Result> {
  if (!(await allowed("coupon", 30, 600))) return fail("error.busy");
  const cart = await bag();
  const clean = String(code).trim().toUpperCase().slice(0, 40);
  if (!clean) {
    await db.cart.update({ where: { id: cart.id }, data: { couponCode: null } });
    return { ok: true };
  }
  const coupon = await db.coupon.findUnique({ where: { code: clean } });
  if (!coupon) return fail("coupon.invalid");
  const view = await priceCart(db, { ...(await loadCart(db, cart.token))!, couponCode: clean });
  const problem = view.totals.couponProblem;
  if (problem) return fail(`coupon.${problem}`, { vars: { min: money(coupon.minSubtotal) } });
  await db.cart.update({ where: { id: cart.id }, data: { couponCode: clean } });
  return { ok: true };
}

const giftSchema = z.object({
  boxId: id, wrapId: id.nullable(), cardId: id.nullable(), toName: z.string().trim().max(60), message: z.string().trim().max(300),
  items: z.array(z.object({ variantId: id, qty: z.number().int().min(1).max(MAX_QTY) })).min(1).max(20),
});
export async function addGift(input: z.input<typeof giftSchema>): Promise<Result<{ count: number }>> {
  const p = giftSchema.safeParse(input);
  if (!p.success) return fail("error.generic");
  const g = p.data;
  const options = await db.giftOption.findMany({ where: { id: { in: [g.boxId, g.wrapId, g.cardId].filter((x): x is string => !!x) }, active: true } });
  const box = options.find((o) => o.id === g.boxId && o.kind === "BOX");
  if (!box) return fail("gift.needBox");
  if ((g.wrapId && !options.some((o) => o.id === g.wrapId && o.kind === "WRAP")) || (g.cardId && !options.some((o) => o.id === g.cardId && o.kind === "CARD"))) return fail("error.generic");
  if (g.items.reduce((s, i) => s + i.qty, 0) > box.maxItems) return fail("gift.full");
  const cart = await bag();
  const variants = await db.variant.findMany({ where: { id: { in: g.items.map((i) => i.variantId) }, active: true, product: { status: "ACTIVE", giftBoxOk: true } }, include: { product: true } });
  for (const i of g.items) {
    const v = variants.find((x) => x.id === i.variantId);
    if (!v) return fail("error.generic");
    const want = g.items.filter((x) => x.variantId === v.id).reduce((s, x) => s + x.qty, 0);
    if ((await inBag(cart.id, v.id)) + want > v.stock) return fail("error.stock", { vars: { name: v.product.nameEn } });
  }
  await db.cartGift.create({
    data: { cartId: cart.id, boxId: g.boxId, wrapId: g.wrapId, cardId: g.cardId, toName: g.toName || null, message: g.cardId ? g.message || null : null, items: { create: g.items.map((i) => ({ ...i, cartId: cart.id })) } },
  });
  return { ok: true, count: await cartCount() };
}

// ───── wishlist ─────
export async function toggleWishlist(productId: string): Promise<Result<{ saved: boolean }>> {
  if (!id.safeParse(productId).success || !(await db.product.count({ where: { id: productId } }))) return fail("error.generic");
  const user = await currentUser();
  const owner = user ? { userId: user.id } : { token: await ensureToken() };
  const { count } = await db.wishlistItem.deleteMany({ where: { ...owner, productId } });
  if (!count) await db.wishlistItem.createMany({ data: { ...owner, productId }, skipDuplicates: true });
  return { ok: true, saved: !count };
}

// ───── checkout ─────
const phone = z.string().transform((v, ctx) => normalisePhone(v) ?? (ctx.addIssue({ code: "custom", message: "error.phone" }), z.NEVER));
const orderSchema = z.object({
  name: z.string().trim().min(2, "error.required").max(80), phone, email: z.union([z.literal(""), z.email("error.email").max(120)]),
  line1: z.string().trim().min(3, "error.required").max(120), line2: z.string().trim().max(120), city: z.string().trim().min(2, "error.required").max(60),
  district: z.enum(DISTRICTS, "error.district"), surprise: z.boolean(), recipientName: z.string().trim().max(80), recipientPhone: z.union([z.literal(""), phone]),
  deliveryDate: z.union([z.literal(""), z.iso.date()]), note: z.string().trim().max(500), method: z.enum(["COD", "BANK_TRANSFER", "PAYHERE"]), locale: z.enum(["en", "si"]), expectedTotal: z.number().int(),
}).refine((v) => !v.surprise || v.recipientName.length > 1, { path: ["recipientName"], message: "error.required" });

export async function checkout(input: z.input<typeof orderSchema>): Promise<Result<{ token: string }>> {
  if (!(await allowed("order", 12, 3600))) return fail("error.busy");
  const p = orderSchema.safeParse(input);
  if (!p.success) return problems(p.error);
  const v = p.data;
  const token = await readToken();
  if (!token) return fail("cart.empty");
  const { checkout: cfg } = await getSettings();
  const enabled = { COD: cfg.codEnabled, BANK_TRANSFER: cfg.bankEnabled && !!cfg.bankDetails.trim(), PAYHERE: cfg.payhereEnabled && payhereReady() }[v.method];
  // A free order has nothing to pay, so it needs no payment method; placeOrder checks the total really is 0.
  if (v.expectedTotal === 0) v.method = "COD";
  else if (!enabled) return fail("checkout.codOff");
  const user = await currentUser();
  if (!user) return fail("login.title");
  try {
    const order = await placeOrder(token, {
      name: v.name, phone: v.phone, email: v.email || user?.email || null, line1: v.line1, line2: v.line2 || null, city: v.city, district: v.district, surprise: v.surprise,
      recipientName: v.surprise ? v.recipientName : null, recipientPhone: v.surprise ? v.recipientPhone || null : null, deliveryDate: v.deliveryDate ? new Date(v.deliveryDate) : null, note: v.note || null,
    }, { userId: user?.id ?? null, method: v.method, locale: v.locale, expectedTotal: v.expectedTotal, codMax: cfg.codMax });
    refresh("catalog");
    if (order.email) {
      const number = cfg.orderPrefix + (1000 + order.seq);
      await sendMail(order.email, `Your order ${number}`, [`Thank you, ${order.name}. We have your order ${number}.`, `Total: ${money(order.total)}`, "Your parcel comes in plain outer packaging."], { label: "See your order", url: `${SITE_URL}${v.locale === "si" ? "/si" : ""}/order/${order.token}` });
    }
    return { ok: true, token: order.token };
  } catch (e) {
    if (!(e instanceof OrderError)) throw e;
    if (e.code === "stock") return fail("error.stock", { vars: { name: e.detail ?? "" } });
    if (e.code === "coupon") return fail(`coupon.${e.message}` as MessageKey, { vars: { min: "" } });
    if (e.code === "payment") return fail("checkout.codOff");
    return fail(e.code === "empty" ? "cart.empty" : e.code === "zone" ? "error.district" : "error.changed");
  }
}

export async function trackOrder(number: string, tel: string): Promise<Result<{ token: string }>> {
  if (!(await allowed("track", 15, 900))) return fail("error.busy");
  const { checkout: cfg } = await getSettings();
  const raw = String(number).trim().toUpperCase();
  const digits = (raw.startsWith(cfg.orderPrefix.toUpperCase()) ? raw.slice(cfg.orderPrefix.length) : raw).replace(/\D/g, "");
  const p = normalisePhone(String(tel));
  const seq = Number(digits) - 1000;
  if (!p || !Number.isSafeInteger(seq) || seq < 1 || seq > 2_000_000_000) return fail("track.missing");
  const order = await db.order.findFirst({ where: { seq, phone: p }, select: { token: true } });
  return order ? { ok: true, token: order.token } : fail("track.missing");
}

export async function uploadSlip(form: FormData): Promise<Result> {
  if (!(await allowed("slip", 10, 3600))) return fail("error.busy");
  const order = await db.order.findUnique({ where: { token: String(form.get("token")) } });
  const file = form.get("file");
  if (!order || order.paymentMethod !== "BANK_TRANSFER" || order.status === "CANCELLED" || !["UNPAID", "REVIEW"].includes(order.paymentStatus)) return fail("error.generic");
  if (!(file instanceof File) || !file.size) return fail("error.file");
  try {
    const saved = await store(Buffer.from(await file.arrayBuffer()), { folder: "slips", allow: ["image", "pdf"], maxMb: 4 });
    await db.$transaction([
      db.payment.deleteMany({ where: { orderId: order.id, status: "REVIEW" } }),
      db.payment.create({ data: { orderId: order.id, method: "BANK_TRANSFER", amount: order.total, status: "REVIEW", slipKey: saved.key } }),
      db.order.update({ where: { id: order.id }, data: { paymentStatus: "REVIEW" } }),
      db.orderEvent.create({ data: { orderId: order.id, status: "SLIP" } }),
    ]);
    // Let the shop know there is a slip to check.
    const { store: shop, checkout: cfg } = await getSettings();
    if (shop.email) await sendMail(shop.email, `Payment slip to check: order ${cfg.orderPrefix}${1000 + order.seq}`, [`${order.name} uploaded a bank transfer slip for order ${cfg.orderPrefix}${1000 + order.seq}.`, `Amount: ${money(order.total)}`, "Open the order, check the slip against your bank account, then press Confirm payment. The order is confirmed and the customer is told by email."], { label: "Check the slip", url: `${SITE_URL}/admin/orders/${order.id}` }).catch(() => false);
    return { ok: true };
  } catch (e) {
    console.error("Slip upload", e);
    return fail("error.file");
  }
}

export async function cancelMyOrder(token: string): Promise<Result> {
  const order = await db.order.findUnique({ where: { token: String(token) } });
  // Once money has been sent, a person needs to handle the cancellation and refund.
  if (!order || !["UNPAID", "FAILED"].includes(order.paymentStatus)) return fail("error.generic");
  try {
    await changeStatus(order.id, "CANCELLED", { by: "customer", onlyFrom: ["PENDING"] });
    refresh("catalog");
    return { ok: true };
  } catch { return fail("error.generic"); }
}

export async function requestReturn(token: string, items: { orderItemId: string; qty: number }[], reason: string): Promise<Result> {
  const p = z.object({ items: z.array(z.object({ orderItemId: id, qty: z.number().int().min(1) })).min(1).max(50), reason: z.string().trim().min(3).max(1000) }).safeParse({ items, reason });
  if (!p.success) return fail("error.check");
  const order = await db.order.findUnique({ where: { token: String(token) }, include: { items: true, returns: true } });
  const { checkout: cfg } = await getSettings();
  if (!order?.deliveredAt || order.status !== "DELIVERED" || Date.now() > order.deliveredAt.getTime() + cfg.returnDays * 86_400_000 || order.returns.some((r) => ["REQUESTED", "APPROVED"].includes(r.status))) return fail("error.generic");
  for (const i of p.data.items) {
    const line = order.items.find((x) => x.id === i.orderItemId);
    if (!line || !line.productId || i.qty > line.qty - line.returnedQty) return fail("error.generic");
  }
  await db.returnRequest.create({ data: { orderId: order.id, items: p.data.items, reason: p.data.reason } });
  await db.orderEvent.create({ data: { orderId: order.id, status: "RETURN_REQUESTED", by: "customer" } });
  return { ok: true };
}

// ───── reviews ─────
export async function submitReview(form: FormData): Promise<Result<{ live: boolean }>> {
  if (!(await allowed("review", 6, 3600))) return fail("error.busy");
  const p = z.object({
    productId: id, rating: z.coerce.number().int().min(1, "review.rating").max(5), name: z.string().trim().min(2, "error.required").max(60), title: z.string().trim().max(100),
    body: z.string().trim().min(5, "error.required").max(2000), anonymous: z.boolean(),
  }).safeParse({ productId: form.get("productId"), rating: form.get("rating") ?? 0, name: form.get("name") ?? "", title: form.get("title") ?? "", body: form.get("body") ?? "", anonymous: form.get("anonymous") === "on" });
  if (!p.success) return problems(p.error);
  const user = await currentUser();
  const { reviews: cfg } = await getSettings();
  if (!user && !cfg.guests) return fail("review.signIn");
  if (!(await db.product.count({ where: { id: p.data.productId, status: "ACTIVE" } }))) return fail("error.generic");
  if (user && (await db.review.count({ where: { userId: user.id, productId: p.data.productId } }))) return fail("review.duplicate");
  const files = form.getAll("photos").filter((f): f is File => f instanceof File && f.size > 0).slice(0, 3);
  const images: string[] = [];
  try {
    for (const f of files) images.push((await store(Buffer.from(await f.arrayBuffer()), { folder: "reviews", allow: ["image"], maxMb: 4 })).url);
  } catch { return fail("error.file"); }
  const verified = !!user && (await db.orderItem.count({ where: { productId: p.data.productId, order: { userId: user.id, status: "DELIVERED" } } })) > 0;
  await db.review.create({ data: { ...p.data, title: p.data.title || null, userId: user?.id, images, verified, status: cfg.autoApprove ? "APPROVED" : "PENDING" } });
  if (cfg.autoApprove) { await recountReviews(p.data.productId); refresh("reviews", "catalog"); }
  return { ok: true, live: cfg.autoApprove };
}

// ───── account ─────
const password = z.string().min(8, "account.passwordHint").max(100);
export async function login(email: string, pass: string): Promise<Result<{ staff: boolean }>> {
  try {
    await signIn("credentials", { email, password: pass, redirect: false });
  } catch (e) {
    if (e instanceof AuthError) return fail((e as { code?: string }).code === "too_many" ? "account.tooMany" : "account.badLogin");
    throw e;
  }
  const user = await db.user.findUniqueOrThrow({ where: { email: email.trim().toLowerCase() } });
  await adoptGuest(user.id);
  return { ok: true, staff: user.role === "STAFF" };
}
export async function register(input: { name: string; email: string; password: string; phone: string }): Promise<Result> {
  if (!(await allowed("register", 8, 3600))) return fail("error.busy");
  const p = z.object({ name: z.string().trim().min(2, "error.required").max(80), email: z.email("error.email").max(120), password, phone: z.union([z.literal(""), phone]) }).safeParse(input);
  if (!p.success) return problems(p.error);
  const email = p.data.email.toLowerCase();
  if (await db.user.count({ where: { email } })) return fail("account.exists");
  await db.user.create({ data: { name: p.data.name, email, phone: p.data.phone || null, passwordHash: await bcrypt.hash(p.data.password, 11) } });
  sendWelcome(email, p.data.name);
  const r = await login(email, p.data.password);
  return r.ok ? { ok: true } : r;
}
export async function logout() { await signOut({ redirect: false }); }
export async function googleSignIn(to: string) { await signIn("google", { redirectTo: to.startsWith("/") && !to.startsWith("//") ? to : "/account" }); }

export async function saveProfile(input: { name: string; phone: string }): Promise<Result> {
  const user = await currentUser();
  if (!user) return fail("error.generic");
  const p = z.object({ name: z.string().trim().min(2, "error.required").max(80), phone: z.union([z.literal(""), phone]) }).safeParse(input);
  if (!p.success) return problems(p.error);
  await db.user.update({ where: { id: user.id }, data: { name: p.data.name, phone: p.data.phone || null } });
  return { ok: true };
}
export async function changePassword(current: string, next: string): Promise<Result> {
  const user = await currentUser();
  if (!user || !(await allowed("password", 10, 900))) return fail("error.generic");
  if (!password.safeParse(next).success) return fail("error.check", { fields: { next: "account.passwordHint" } });
  if (user.passwordHash && !(await bcrypt.compare(String(current), user.passwordHash))) return fail("error.check", { fields: { current: "account.badLogin" } });
  await db.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(next, 11), sessionVersion: { increment: 1 } } });
  await signIn("credentials", { email: user.email, password: next, redirect: false });
  return { ok: true };
}
const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");
export async function forgotPassword(email: string, locale: string): Promise<Result> {
  if (!mailReady()) return fail("account.mailOff");
  if (!(await allowed("forgot", 5, 3600))) return fail("error.busy");
  const user = await db.user.findUnique({ where: { email: String(email).trim().toLowerCase() } });
  if (user && !user.disabled) {
    const token = randomBytes(32).toString("base64url");
    await db.passwordResetToken.deleteMany({ where: { userId: user.id } });
    await db.passwordResetToken.create({ data: { userId: user.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 3_600_000) } });
    await sendMail(user.email, "Set a new password", ["Use this link within one hour to set a new password. If you didn't ask for it, you can ignore this email."], { label: "Set a new password", url: `${SITE_URL}${locale === "si" ? "/si" : ""}/account/reset?token=${token}` });
  }
  return { ok: true };
}
export async function resetPassword(token: string, next: string): Promise<Result> {
  if (!password.safeParse(next).success) return fail("account.passwordHint");
  const row = await db.passwordResetToken.findUnique({ where: { tokenHash: hashToken(String(token)) } });
  if (!row || row.expiresAt < new Date()) return fail("account.resetBad");
  const { count } = await db.passwordResetToken.deleteMany({ where: { id: row.id } });
  if (!count) return fail("account.resetBad");
  await db.user.update({ where: { id: row.userId }, data: { passwordHash: await bcrypt.hash(next, 11), sessionVersion: { increment: 1 } } });
  return { ok: true };
}
export async function saveAddress(input: Record<string, string | boolean>): Promise<Result> {
  const user = await currentUser();
  if (!user) return fail("error.generic");
  const p = z.object({
    label: z.string().trim().min(1, "error.required").max(40), name: z.string().trim().min(2, "error.required").max(80), phone, line1: z.string().trim().min(3, "error.required").max(120),
    line2: z.string().trim().max(120), city: z.string().trim().min(2, "error.required").max(60), district: z.enum(DISTRICTS, "error.district"), isDefault: z.boolean(),
  }).safeParse(input);
  if (!p.success) return problems(p.error);
  if ((await db.address.count({ where: { userId: user.id } })) >= 20) return fail("error.generic");
  if (p.data.isDefault) await db.address.updateMany({ where: { userId: user.id }, data: { isDefault: false } });
  await db.address.create({ data: { ...p.data, line2: p.data.line2 || null, userId: user.id } });
  return { ok: true };
}
export async function deleteAddress(addressId: string): Promise<Result> {
  const user = await currentUser();
  if (user) await db.address.deleteMany({ where: { id: String(addressId), userId: user.id } });
  return { ok: true };
}

/** Live options for the gift builder's size and colour picker. */
export async function giftVariants(slug: string) {
  const p = await getProduct(String(slug));
  return p?.giftBoxOk ? p.variants.map((v) => ({ id: v.id, size: v.size, color: v.color, colorSi: v.colorSi, price: v.price, stock: v.stock })) : [];
}
