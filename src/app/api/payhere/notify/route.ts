import { db } from "@/server/db";
import { markPaid } from "@/server/orders";
import { payhereConfig, payhereReady, verifyNotify } from "@/lib/payhere";

/** Called by PayHere's servers. Nothing is trusted until the signature, amount and currency all match. */
export async function POST(req: Request) {
  if (!payhereReady()) return new Response("Not configured", { status: 503 });
  const { merchantId, secret } = payhereConfig();
  const f = Object.fromEntries([...(await req.formData())].map(([k, v]) => [k, String(v)]));
  if (f.merchant_id !== merchantId || !verifyNotify(f, secret)) return new Response("Bad signature", { status: 400 });
  const order = await db.order.findUnique({ where: { id: f.order_id } });
  if (!order) return new Response("Unknown order", { status: 404 });
  const raw = { payment_id: f.payment_id, status_code: f.status_code, method: f.method ?? "", amount: f.payhere_amount };
  if (f.status_code === "2") {
    if (f.payhere_currency !== "LKR" || Math.round(Number(f.payhere_amount) * 100) !== order.total * 100) {
      await db.orderEvent.create({ data: { orderId: order.id, status: "PAYMENT_MISMATCH", public: false, note: `PayHere reported ${f.payhere_currency} ${f.payhere_amount}` } });
      return new Response("Amount mismatch", { status: 400 });
    }
    await markPaid(order.id, { method: "PAYHERE", amount: order.total, reference: f.payment_id, by: "PayHere", raw });
  } else if (["-1", "-2"].includes(f.status_code)) {
    await db.order.updateMany({ where: { id: order.id, paymentStatus: "UNPAID" }, data: { paymentStatus: "FAILED" } });
  } else if (f.status_code === "-3") {
    await db.orderEvent.create({ data: { orderId: order.id, status: "CHARGEBACK", public: false, note: `Payment ${f.payment_id} was charged back.` } });
  }
  return new Response("OK");
}
