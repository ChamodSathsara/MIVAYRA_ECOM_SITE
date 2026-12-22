import { db } from "@/server/db";
import { getSettings, refresh } from "@/server/data";
import { releaseUnpaid } from "@/server/orders";

/** Housekeeping: publishes scheduled posts, frees stock held by unpaid card orders and clears old records. */
export async function GET(req: Request) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return new Response("Unauthorized", { status: 401 });
  const { checkout } = await getSettings();
  const now = new Date();
  const posts = await db.blogPost.updateMany({ where: { status: "SCHEDULED", publishAt: { lte: now } }, data: { status: "PUBLISHED" } });
  const released = await releaseUnpaid(checkout.holdHours);
  await db.rateLimit.deleteMany({ where: { resetAt: { lt: now } } });
  await db.passwordResetToken.deleteMany({ where: { expiresAt: { lt: now } } });
  await db.cart.deleteMany({ where: { updatedAt: { lt: new Date(now.getTime() - 90 * 86_400_000) } } });
  refresh("blog", "catalog", "content");
  return Response.json({ published: posts.count, released });
}
