import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ResourceForm } from "@/components/admin/resource-form";
import { guard, Head, LinkButton } from "@/components/admin/ui";
import { resource } from "@/admin/resources";
import { db } from "@/server/db";
import { getSettings } from "@/server/data";
import { loadRelations } from "@/server/relations";
import { SITE_URL } from "@/server/seo";
import { colomboDay } from "@/lib/utils";

type P = { params: Promise<{ resource: string; id: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> { return { title: resource((await params).resource)?.label }; }
const localTime = (d: Date) => new Date(d.getTime() + 5.5 * 3_600_000).toISOString().slice(0, 16);

export default async function ResourceEdit({ params }: P) {
  const { resource: key, id } = await params;
  const r = resource(key);
  if (!r || (id === "new" && r.fixed)) notFound();
  await guard(r.permission);
  const row = id === "new" ? null : await (db as unknown as Record<string, { findUnique: (a: object) => Promise<Record<string, unknown> | null> }>)[r.model].findUnique({ where: { id }, ...(r.include ? { include: r.include } : {}) });
  if (id !== "new" && !row) notFound();
  const initial: Record<string, unknown> = {};
  for (const f of r.fields) {
    let v = row ? row[f.name] : f.default;
    if (row && f.name === "productIds") v = r.key === "bundles" ? (row.items as { productId: string }[]).map((i) => i.productId) : (row.products as { id: string }[]).map((p) => p.id);
    if (f.type === "datetime") v = v ? localTime(v as Date) : f.name === "publishAt" ? localTime(new Date()) : "";
    if (f.type === "date") v = colomboDay((v as Date) ?? new Date());
    initial[f.name] = v ?? ({ tags: [], relations: [], rows: [], checks: [], seo: {}, bool: false } as Record<string, unknown>)[f.type] ?? "";
  }
  const relations = await loadRelations(new Set(r.fields.flatMap((f) => (f.type === "relation" || f.type === "relations" ? [f.source as string] : []))));
  const { seo } = await getSettings();
  const live = row?.slug && r.publicPath ? r.publicPath + row.slug : r.key === "page-seo" ? String(row?.path) : null;
  return (
    <>
      <Head title={row ? String(row[r.title] || r.one) : `New ${r.one}`} back={{ href: `/admin/r/${r.key}`, label: r.label }} action={live && <LinkButton variant="outline" href={live}>View on website</LinkButton>} />
      <ResourceForm key={id} resourceKey={r.key} id={row ? id : null} fields={r.fields} initial={initial} relations={relations} one={r.one} title={r.title} path={r.publicPath} fixedPath={r.key === "page-seo" ? String(row?.path) : undefined} fixed={r.fixed} siteUrl={SITE_URL} suffix={seo.titleSuffix} />
    </>
  );
}
