import { Pager, SearchBox } from "@/components/admin/kit";
import { DataTable, guard, Head, pageOf } from "@/components/admin/ui";
import { db } from "@/server/db";
import { flat, type Search } from "@/server/page-utils";
import { formatDate } from "@/lib/utils";
export const metadata = { title: "Audit log" };
export default async function Audit({ searchParams }: { searchParams: Search }) {
  await guard("staff");
  const q = flat(await searchParams), page = pageOf(q), text = { contains: q.q, mode: "insensitive" as const }, where = q.q ? { OR: [{ userEmail: text }, { entity: text }, { action: text }, { summary: text }] } : {};
  const [rows, n] = await Promise.all([db.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, take: 50, skip: (page - 1) * 50 }), db.auditLog.count({ where })]);
  return <><Head title="Audit log" intro="Every change made in the admin. Entries can't be edited or deleted here." /><div className="mb-4 flex"><SearchBox placeholder="Person, area or action" /></div><DataTable head={["When", "Who", "Area", "Action", "Details"]} empty="Nothing recorded yet.">{rows.map((a) => <tr key={a.id}><td className="whitespace-nowrap">{formatDate(a.createdAt, "en", true)}</td><td>{a.userEmail}</td><td>{a.entity}</td><td>{a.action}</td><td className="max-w-md break-words">{a.summary}</td></tr>)}</DataTable><Pager page={page} pages={Math.ceil(n / 50)} /></>;
}
