import { createHash, timingSafeEqual } from "node:crypto";

const md5 = (s: string) => createHash("md5").update(s).digest("hex").toUpperCase();

export const payhereConfig = () => ({
  merchantId: process.env.PAYHERE_MERCHANT_ID ?? "",
  secret: process.env.PAYHERE_MERCHANT_SECRET ?? "",
  url: process.env.PAYHERE_SANDBOX === "false" ? "https://www.payhere.lk/pay/checkout" : "https://sandbox.payhere.lk/pay/checkout",
});
export const payhereReady = () => !!(payhereConfig().merchantId && payhereConfig().secret);

export const checkoutHash = (merchantId: string, orderId: string, amount: number, currency: string, secret: string) =>
  md5(merchantId + orderId + amount.toFixed(2) + currency + md5(secret));

export function verifyNotify(f: Record<string, string>, secret: string) {
  const expected = md5(`${f.merchant_id}${f.order_id}${f.payhere_amount}${f.payhere_currency}${f.status_code}${md5(secret)}`);
  const got = (f.md5sig ?? "").toUpperCase();
  return got.length === expected.length && timingSafeEqual(Buffer.from(got), Buffer.from(expected));
}
