import Link from "next/link";
import { Img } from "@/components/image";
import { ReviewActions } from "@/components/admin/misc";
import { Pager, Tabs } from "@/components/admin/kit";
import { Badge } from "@/components/ui/badge";
import { guard, Head, PAGE, pageOf } from "@/components/admin/ui";
import { db } from "@/server/db";
import { flat, type Search } from "@/server/page-utils";
import { formatDate } from "@/lib/utils";
export const metadata = { title: "Reviews" };
export default async function Reviews({ searchParams }: { searchParams: Search }) {
  await guard("reviews");
  const q = flat(await searchParams), page = pageOf(q), status = q.status === "APPROVED" || q.status === "HIDDEN" ? q.status : ("PENDING" as const);
  const [rows, n] = await Promise.all([db.review.findMany({ where: { status }, orderBy: { createdAt: "desc" }, take: PAGE, skip: (page - 1) * PAGE, include: { product: true, user: true } }), db.review.count({ where: { status } })]);
  return <><Head title="Reviews" /><div className="mb-4"><Tabs name="status" options={[{ value: "", label: "Waiting" }, { value: "APPROVED", label: "Published" }, { value: "HIDDEN", label: "Hidden" }]} /></div>
    <ul className="grid gap-4">{rows.map((r) => <li key={r.id} className="border bg-white p-5"><div className="flex flex-wrap items-center gap-x-3 gap-y-1"><span aria-label={`${r.rating} out of 5`} className="text-gold-deep">{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</span><strong className="font-medium">{r.name}</strong>{r.anonymous && <Badge>Shown as anonymous</Badge>}{r.verified && <Badge tone="ok">Verified purchase</Badge>}<span className="text-muted">{formatDate(r.createdAt)}</span></div><Link className="link" href={`/product/${r.product.slug}`}>{r.product.nameEn}</Link>{r.title && <p className="mt-2 font-medium">{r.title}</p>}<p className="mt-1 max-w-3xl whitespace-pre-line">{r.body}</p>{r.images.length > 0 && <div className="mt-3 flex gap-2">{r.images.map((u) => <a key={u} href={u} target="_blank" rel="noreferrer" className="relative block size-24"><Img src={u} alt="Customer photo" fill sizes="96px" className="object-cover" /></a>)}</div>}{r.reply && <p className="mt-3 border-l-2 border-gold pl-3 text-muted">{r.reply}</p>}<ReviewActions key={r.reply} id={r.id} status={r.status} reply={r.reply ?? ""} /></li>)}</ul>{!rows.length && <p className="border bg-white p-12 text-center text-muted">Nothing here.</p>}<Pager page={page} pages={Math.ceil(n / PAGE)} /></>;
}
