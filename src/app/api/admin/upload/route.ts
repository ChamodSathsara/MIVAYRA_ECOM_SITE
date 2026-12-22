import { uploadLocal } from "@/server/actions/admin";
/** Used only when Cloudinary isn't set up, i.e. on your own computer. */
export async function POST(req: Request) {
  const r = await uploadLocal(await req.formData());
  return Response.json(r, { status: r.ok ? 200 : 400 });
}
