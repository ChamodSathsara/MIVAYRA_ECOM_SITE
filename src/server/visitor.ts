import "server-only";
import { randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { db } from "./db";
import { currentUser } from "./auth";

const COOKIE = "mv_bag";
export const readToken = async () => (await cookies()).get(COOKIE)?.value ?? null;
/** Only callable from actions and route handlers, where cookies can be set. */
export async function ensureToken() {
  const jar = await cookies();
  const existing = jar.get(COOKIE)?.value;
  if (existing) return existing;
  const token = randomBytes(24).toString("base64url");
  jar.set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" && !process.env.NEXT_PUBLIC_SITE_URL?.startsWith("http://"), maxAge: 60 * 60 * 24 * 90, path: "/" });
  return token;
}
export const clientIp = async () => (await headers()).get("x-forwarded-for")?.split(",")[0].trim() || "local";

export async function wishlistIds(): Promise<string[]> {
  const [user, token] = [await currentUser(), await readToken()];
  if (!user && !token) return [];
  const rows = await db.wishlistItem.findMany({ where: user ? { userId: user.id } : { token }, orderBy: { createdAt: "desc" }, select: { productId: true } });
  return rows.map((r) => r.productId);
}

/** Moves a guest's bag and wishlist to their account after they sign in. */
export async function adoptGuest(userId: string) {
  const token = await readToken();
  if (!token) return;
  const guest = await db.wishlistItem.findMany({ where: { token } });
  for (const w of guest) await db.wishlistItem.upsert({ where: { userId_productId: { userId, productId: w.productId } }, create: { userId, productId: w.productId }, update: {} });
  await db.wishlistItem.deleteMany({ where: { token } });
  await db.cart.updateMany({ where: { token }, data: { userId } });
}
