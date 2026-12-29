"use client";
import Link from "next/link";
import { useState } from "react";
import { Pencil } from "lucide-react";
import { Img } from "@/components/image";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { duplicateProduct, setProductStatus } from "@/server/actions/admin";
import { useAct } from "./kit";
import { money } from "@/lib/utils";

export function ProductTable({ rows }: { rows: { id: string; code: string | null; name: string; image: string | null; status: string; price: number; stock: number; low: boolean; categories: string; sold: number }[] }) {
  const [sel, setSel] = useState<string[]>([]);
  const { busy, act } = useAct();
  const bulk = (s: "DRAFT" | "ACTIVE" | "ARCHIVED", done: string) => act(() => setProductStatus(sel, s), done, () => setSel([]));
  return (
    <>
      <div className="mb-3 flex min-h-10 flex-wrap items-center gap-2">{sel.length > 0 && <><span>{sel.length} chosen</span><Button size="sm" variant="outline" disabled={busy} onClick={() => bulk("ACTIVE", "Now live")}>Make live</Button><Button size="sm" variant="outline" disabled={busy} onClick={() => bulk("DRAFT", "Hidden from the shop")}>Hide</Button><Button size="sm" variant="outline" disabled={busy} onClick={() => bulk("ARCHIVED", "Archived")}>Archive</Button></>}</div>
      <div className="overflow-x-auto border bg-white"><table className="w-full text-left [&_td]:px-3 [&_td]:py-2 [&_tr]:border-b"><thead className="bg-blush/70"><tr><th className="px-3 py-2"><input type="checkbox" aria-label="Choose all" className="size-5 accent-burgundy" checked={sel.length === rows.length} onChange={(e) => setSel(e.target.checked ? rows.map((r) => r.id) : [])} /></th>{["Product", "Status", "Price", "Stock", "Sold", ""].map((h) => <th key={h} className="px-3 py-2 font-medium">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r) => <tr key={r.id} className="hover:bg-ivory"><td><input type="checkbox" aria-label={`Choose ${r.name}`} className="size-5 accent-burgundy" checked={sel.includes(r.id)} onChange={(e) => setSel(e.target.checked ? [...sel, r.id] : sel.filter((x) => x !== r.id))} /></td><td><Link href={`/admin/products/${r.id}`} className="flex items-center gap-3"><span className="relative block h-14 w-11 shrink-0 bg-blush">{r.image && <Img src={r.image} alt="" fill sizes="44px" className="object-cover" />}</span><span><span className="font-medium text-burgundy hover:underline">{r.name}</span><span className="block text-sm text-muted">{r.code && <span className="mr-2 font-medium text-charcoal">{r.code}</span>}{r.categories}</span></span></Link></td><td><Badge tone={r.status === "ACTIVE" ? "ok" : "neutral"}>{r.status === "ACTIVE" ? "Live" : r.status === "DRAFT" ? "Draft" : "Archived"}</Badge></td><td className="whitespace-nowrap">{money(r.price)}</td><td>{r.stock} {r.stock === 0 ? <Badge tone="bad">Sold out</Badge> : r.low && <Badge tone="warn">Low</Badge>}</td><td>{r.sold}</td><td className="text-right"><span className="inline-flex items-center gap-4 whitespace-nowrap"><Link href={`/admin/products/${r.id}`} aria-label={`Edit ${r.name}`} className="inline-flex min-h-9 items-center gap-1.5 border border-burgundy px-3.5 text-burgundy transition-colors hover:bg-burgundy hover:text-gold"><Pencil className="size-4" aria-hidden />Edit</Link><button className="link" disabled={busy} onClick={() => act(() => duplicateProduct(r.id), "Copied as a draft")}>Duplicate</button></span></td></tr>)}</tbody></table></div>
    </>
  );
}
