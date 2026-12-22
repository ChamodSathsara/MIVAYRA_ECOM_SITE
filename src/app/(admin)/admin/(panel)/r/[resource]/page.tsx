import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Img } from "@/components/image";
import { MoveButtons, Toggle } from "@/components/admin/resource-list";
import { Pager, SearchBox } from "@/components/admin/kit";
import { DataTable, guard, Head, LinkButton, PAGE, pageOf, Status } from "@/components/admin/ui";
import { resource } from "@/admin/resources";
import { db } from "@/server/db";
import { flat, type Search } from "@/server/page-utils";
import { formatDate, money } from "@/lib/utils";

type P = { params: Promise<{ resource: string }>; searchParams: Search };
export async function generateMetadata({ params }: P): Promise<Metadata> { return { title: resource((await params).resource)?.label }; }
type Row = Record<string, unknown> & { id: string };
const get = (o: unknown, path: string): unknown => path.split(".").reduce<unknown>((v, k) => (v as Record<string, unknown> | null)?.[k], o);

export default async function ResourceList({ params, searchParams }: P) {
  const r = resource((await params).resource);
  if (!r) notFound();
  await guard(r.permission);
  const q = flat(await searchParams), page = pageOf(q);
  const t = (db as unknown as Record<string, { findMany: (a: object) => Promise<Row[]>; count: (a: object) => Promise<number> }>)[r.model];
  const where = q.q && r.search ? { OR: r.search.map((k) => ({ [k]: { contains: q.q, mode: "insensitive" } })) } : {};
  const all = !!r.sortable;
  let rows = await t.findMany({ where, orderBy: r.orderBy, ...(r.include ? { include: r.include } : {}), ...(all ? {} : { take: PAGE, skip: (page - 1) * PAGE }) });
  const total = all ? rows.length : await t.count({ where });
  if (r.subtree && !q.q) { const kids = (id: string | null, d: number): Row[] => rows.filter((x) => (x.parentId ?? null) === id).flatMap((x) => [{ ...x, _depth: d }, ...kids(x.id, d + 1)]); rows = kids(null, 0); }
  const group = (x: Row) => ["parentId", "menu", "kind", "placement"].map((k) => String(x[k] ?? "")).join("|");
  const showMove = r.sortable && !q.q;
  const labels = Object.fromEntries(r.fields.flatMap((f) => (f.type === "select" ? f.options.map((o) => [o.value, o.label]) : [])));
  return (
    <>
      <Head title={r.label} intro={r.intro} action={!r.fixed && <LinkButton href={`/admin/r/${r.key}/new`}>Add {/^[aeiou]/.test(r.one) ? "an" : "a"} {r.one}</LinkButton>} />
      {r.search && <div className="mb-4 flex"><SearchBox placeholder={`Search ${r.label.toLowerCase()}`} /></div>}
      <DataTable head={[...(showMove ? ["Order"] : []), ...r.columns.map((c) => c.label), ""]} empty={q.q ? "Nothing matches that search." : `Nothing here yet. Add your first ${r.one}.`}>
        {rows.map((x) => { const peers = rows.filter((y) => group(y) === group(x)); return (
          <tr key={x.id}>
            {showMove && <td className="w-24"><MoveButtons resourceKey={r.key} id={x.id} first={peers[0]?.id === x.id} last={peers.at(-1)?.id === x.id} /></td>}
            {r.columns.map((c, i) => { const v = get(x, c.name); const main = c.kind !== "image" && r.columns.findIndex((k) => k.kind !== "image") === i; let cell: React.ReactNode;
              if (c.kind === "image") cell = v ? <span className="relative block size-11 bg-blush"><Img src={String(v)} alt="" fill sizes="44px" className="object-cover" /></span> : null;
              else if (c.kind === "bool") cell = r.fields.some((f) => f.name === c.name && f.type === "bool") ? <Toggle resourceKey={r.key} id={x.id} name={c.name} value={!!v} label={`${c.label}: ${get(x, r.title)}`} /> : v ? "Yes" : "";
              else if (c.kind === "money") cell = v == null ? "" : money(Number(v));
              else if (c.kind === "date") cell = v ? formatDate(v as Date) : "";
              else if (c.kind === "status") cell = labels[String(v)] ?? <Status s={String(v)} />;
              else cell = Array.isArray(v) ? (v.includes("*") ? "Everything" : v.join(", ")) : String(v ?? "");
              return <td key={c.name}>{main ? <Link href={`/admin/r/${r.key}/${x.id}`} className="font-medium text-burgundy hover:underline" style={{ paddingLeft: `${Number(x._depth ?? 0) * 1.5}rem` }}>{cell || "Untitled"}</Link> : cell}</td>; })}
            <td className="text-right"><Link href={`/admin/r/${r.key}/${x.id}`} className="link">Edit</Link></td>
          </tr>); })}
      </DataTable>
      {!all && <Pager page={page} pages={Math.ceil(total / PAGE)} />}
    </>
  );
}
