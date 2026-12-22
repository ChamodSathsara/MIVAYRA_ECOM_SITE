import { can, currentUser } from "@/server/auth";
import { db } from "@/server/db";
import { readPrivate } from "@/server/storage";
export async function GET(req: Request) {
  const user = await currentUser();
  if (!can(user, "payments") && !can(user, "orders")) return new Response("Forbidden", { status: 403 });
  const p = await db.payment.findUnique({ where: { id: new URL(req.url).searchParams.get("id") ?? "" } });
  if (!p?.slipKey) return new Response("Not found", { status: 404 });
  const f = await readPrivate(p.slipKey).catch(() => null);
  if (!f) return new Response("Not found", { status: 404 });
  if ("redirect" in f) return Response.redirect(f.redirect, 302);
  return new Response(new Uint8Array(f.bytes), { headers: { "Content-Type": f.mime, "Content-Disposition": "inline", "Cache-Control": "private, no-store" } });
}
