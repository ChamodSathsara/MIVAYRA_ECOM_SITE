import { MediaCard, MediaUpload } from "@/components/admin/misc";
import { Pager, SearchBox } from "@/components/admin/kit";
import { guard, Head, pageOf } from "@/components/admin/ui";
import { db } from "@/server/db";
import { flat, type Search } from "@/server/page-utils";
export const metadata = { title: "Media library" };
export default async function Media({ searchParams }: { searchParams: Search }) {
  await guard("catalog", "content");
  const q = flat(await searchParams), page = pageOf(q), text = { contains: q.q, mode: "insensitive" as const }, where = q.q ? { OR: [{ alt: text }, { url: text }] } : {};
  const [rows, n] = await Promise.all([db.media.findMany({ where, orderBy: { createdAt: "desc" }, take: 48, skip: (page - 1) * 48 }), db.media.count({ where })]);
  return <><Head title="Media library" action={<MediaUpload />} /><div className="mb-4 flex"><SearchBox placeholder="Search files" /></div><ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-6">{rows.map((m) => <MediaCard key={m.id} m={m} />)}</ul><Pager page={page} pages={Math.ceil(n / 48)} /></>;
}
