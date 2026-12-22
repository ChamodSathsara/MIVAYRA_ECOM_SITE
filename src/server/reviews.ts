import { db } from "./db";
export async function recountReviews(productId: string) {
  const a = await db.review.aggregate({ where: { productId, status: "APPROVED" }, _avg: { rating: true }, _count: true });
  await db.product.update({ where: { id: productId }, data: { ratingAvg: a._avg.rating ?? 0, ratingCount: a._count } });
}
