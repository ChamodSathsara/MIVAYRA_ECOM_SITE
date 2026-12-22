import "server-only";
import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { v2 as cloudinary } from "cloudinary";

export const cloudinaryReady = () => !!(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET);
const cl = () => {
  cloudinary.config({ cloud_name: process.env.CLOUDINARY_CLOUD_NAME, api_key: process.env.CLOUDINARY_API_KEY, api_secret: process.env.CLOUDINARY_API_SECRET, secure: true });
  return cloudinary;
};

/** Decides the type from the file's own bytes; the name and the browser's claim are ignored. */
export function sniff(b: Uint8Array): { ext: string; mime: string; kind: "image" | "video" | "pdf" } | null {
  const s = (a: number, z: number) => String.fromCharCode(...b.slice(a, z));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: "jpg", mime: "image/jpeg", kind: "image" };
  if (b[0] === 0x89 && s(1, 4) === "PNG") return { ext: "png", mime: "image/png", kind: "image" };
  if (s(0, 4) === "RIFF" && s(8, 12) === "WEBP") return { ext: "webp", mime: "image/webp", kind: "image" };
  if (s(4, 12) === "ftypavif") return { ext: "avif", mime: "image/avif", kind: "image" };
  if (s(4, 8) === "ftyp") return { ext: "mp4", mime: "video/mp4", kind: "video" };
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return { ext: "webm", mime: "video/webm", kind: "video" };
  if (s(0, 5) === "%PDF-") return { ext: "pdf", mime: "application/pdf", kind: "pdf" };
  return null;
}

const PRIVATE_DIR = path.join(process.cwd(), ".private-uploads");

export async function store(bytes: Buffer, opts: { folder: "media" | "reviews" | "slips"; allow: ("image" | "video" | "pdf")[]; maxMb: number }) {
  if (bytes.length > opts.maxMb * 1024 * 1024) throw new Error(`The file is larger than ${opts.maxMb} MB.`);
  const type = sniff(bytes);
  if (!type || !opts.allow.includes(type.kind)) throw new Error("This type of file isn't accepted. Use JPG, PNG or WebP.");
  const isPrivate = opts.folder === "slips";
  const name = `${Date.now().toString(36)}-${randomBytes(9).toString("hex")}`;
  if (cloudinaryReady()) {
    const res = await cl().uploader.upload(`data:${type.mime};base64,${bytes.toString("base64")}`, {
      folder: `mivayra/${opts.folder}`, public_id: name, type: isPrivate ? "authenticated" : "upload", resource_type: type.kind === "video" ? "video" : "image",
    });
    return { url: isPrivate ? "" : res.secure_url, key: `cld:${res.public_id}.${res.format}`, kind: type.kind, width: res.width as number, height: res.height as number };
  }
  if (process.env.VERCEL) throw new Error("Image storage isn't set up yet. Add the Cloudinary keys to the site's environment.");
  const file = `${name}.${type.ext}`;
  const dir = isPrivate ? PRIVATE_DIR : path.join(process.cwd(), "public", "uploads", opts.folder);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, file), bytes);
  return { url: isPrivate ? "" : `/uploads/${opts.folder}/${file}`, key: `local:${file}`, kind: type.kind, width: undefined, height: undefined };
}

/** Bank slips: a short-lived signed link on Cloudinary, or the bytes themselves on a local machine. */
export async function readPrivate(key: string): Promise<{ redirect: string } | { bytes: Buffer; mime: string }> {
  if (key.startsWith("cld:")) {
    const id = key.slice(4), dot = id.lastIndexOf(".");
    return { redirect: cl().utils.private_download_url(id.slice(0, dot), id.slice(dot + 1), { type: "authenticated", resource_type: "image", expires_at: Math.floor(Date.now() / 1000) + 300 }) };
  }
  const bytes = await readFile(path.join(PRIVATE_DIR, path.basename(key.slice(6))));
  return { bytes, mime: sniff(bytes)?.mime ?? "application/octet-stream" };
}

export function signDirectUpload() {
  const timestamp = Math.floor(Date.now() / 1000);
  const params = { timestamp, folder: "mivayra/media" };
  return { ...params, signature: cl().utils.api_sign_request(params, process.env.CLOUDINARY_API_SECRET!), apiKey: process.env.CLOUDINARY_API_KEY!, cloudName: process.env.CLOUDINARY_CLOUD_NAME! };
}
export async function removeFile(key: string, kind: string) {
  if (key.startsWith("cld:") && cloudinaryReady()) await cl().uploader.destroy(key.slice(4).replace(/\.[^.]+$/, ""), { resource_type: kind === "video" ? "video" : "image" });
}
