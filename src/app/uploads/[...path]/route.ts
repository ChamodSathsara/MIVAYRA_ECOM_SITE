import { readFile } from "node:fs/promises";
import path from "node:path";
import { sniff } from "@/server/storage";

/** `next start` only serves files that were in /public at build time, so newer local uploads are read here. */
export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const parts = (await params).path;
  if (parts.length !== 2 || !["media", "reviews"].includes(parts[0]) || !/^[\w-]+\.(jpg|png|webp|avif|mp4|webm)$/.test(parts[1])) return new Response("Not found", { status: 404 });
  const bytes = await readFile(path.join(process.cwd(), "public", "uploads", parts[0], parts[1])).catch(() => null);
  const type = bytes && sniff(bytes);
  if (!bytes || !type) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(bytes), { headers: { "Content-Type": type.mime, "Cache-Control": "public, max-age=31536000, immutable" } });
}
