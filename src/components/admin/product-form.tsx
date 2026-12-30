"use client";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, ImagePlus, Plus, X } from "lucide-react";
import { Img } from "@/components/image";
import { Button } from "@/components/ui/button";
import { Check, Field, Input, Select, Textarea } from "@/components/ui/form";
import { deleteProduct, duplicateProduct, saveProduct, type ProductInput } from "@/server/actions/admin";
import { Picker, SeoPanel, TagsInput, type Option } from "./fields";
import { MediaDialog } from "./media";
import { useDirty } from "./resource-form";
import type { SeoData } from "@/lib/seo-score";
import { slugify } from "@/lib/utils";

const RichEditor = dynamic(() => import("./editor").then((m) => m.RichEditor), { ssr: false, loading: () => <div className="min-h-56 border bg-white" /> });
type V = { id: string | null; sku: string; size: string; colorName: string; colorNameSi: string | null; colorHex: string; price: string; stock: string; lowStockAt: string; active: boolean };
export type ProductForm = Omit<ProductInput, "variants" | "price" | "compareAt" | "cost" | "seo"> & { variants: V[]; price: string; compareAt: string; cost: string; seo: SeoData };
const Box = ({ title, children }: { title: string; children: React.ReactNode }) => <section className="border bg-white p-5 sm:p-7"><h2 className="mb-5 font-display text-xl">{title}</h2>{children}</section>;

export function ProductEditor({ id, initial, options, siteUrl, suffix, naughtyId = null }: { id: string | null; initial: ProductForm; options: Record<string, Option[]>; siteUrl: string; suffix: string; naughtyId?: string | null }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [busy, start] = useTransition();
  const [pics, setPics] = useState(false), [vid, setVid] = useState(false);
  const [gen, setGen] = useState({ sizes: "S, M, L, XL", color: "", colorSi: "", hex: "#520e27" });
  const { dirty, saved } = useDirty(v);
  const set = <K extends keyof ProductForm>(k: K, x: ProductForm[K]) => setV((o) => ({ ...o, [k]: x }));
  const text = (k: "code" | "nameEn" | "nameSi" | "shortEn" | "shortSi" | "slug" | "videoUrl") => ({ value: v[k], onChange: (e: { target: { value: string } }) => set(k, e.target.value) });
  const digits = (s: string) => s.replace(/[^\d]/g, "");
  const colours = [...new Set(v.variants.map((x) => x.colorName).filter(Boolean))];
  const setVar = (i: number, p: Partial<V>) => set("variants", v.variants.map((x, n) => (n === i ? { ...x, ...p } : x)));
  const setImg = (i: number, p: Partial<ProductForm["images"][number]>) => set("images", v.images.map((x, n) => (n === i ? { ...x, ...p } : x)));
  const swap = (i: number, d: number) => { const n = [...v.images]; [n[i], n[i + d]] = [n[i + d], n[i]]; set("images", n); };
  const slug = slugify(v.slug || v.nameEn);
  const margin = Number(v.price) && Number(v.cost) ? Math.round((1 - Number(v.cost) / Number(v.price)) * 100) : null;
  const er = (k: string) => errs[k];
  const generate = () => {
    const sizes = gen.sizes.split(",").map((s) => s.trim()).filter(Boolean);
    const add = sizes.filter((s) => !v.variants.some((x) => x.size.toLowerCase() === s.toLowerCase() && x.colorName.toLowerCase() === gen.color.trim().toLowerCase())).map((size): V => ({ id: null, sku: "", size, colorName: gen.color.trim(), colorNameSi: gen.colorSi.trim() || null, colorHex: gen.hex, price: "", stock: "0", lowStockAt: "3", active: true }));
    if (add.length) set("variants", [...v.variants, ...add]); else toast.error("Those sizes are already in the list.");
  };
  return (
    <form noValidate className="grid gap-6" onSubmit={(e) => { e.preventDefault(); start(async () => {
      const r = await saveProduct(id, v as unknown as ProductInput).catch(() => null);
      if (!r?.ok) { setErrs(r?.fields ?? {}); toast.error(r?.fields ? Object.entries(r.fields)[0][1] && `${r.error}` : r?.error ?? "The connection dropped. Please try again."); setTimeout(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), 30); return; }
      saved(); setErrs({}); toast.success("Saved");
      if (id) router.refresh(); else router.push(`/admin/products/${r.id}`);
    }); }}>
      <Box title="Details"><div className="grid gap-5 sm:grid-cols-2">
        <Field label="Name" error={er("nameEn")} className="sm:col-span-2"><Input {...text("nameEn")} /></Field>
        <Field label="Product code" hint={v.code ? "Customers see this on the product page and can search for it." : "Leave empty and the next code (like MV-1006) is given when you save."} error={er("code")}><Input {...text("code")} placeholder="MV-…" className="uppercase" onBlur={() => set("code", v.code.trim().toUpperCase())} /></Field>
        <Field label="Short description" className="sm:col-span-2"><Textarea {...text("shortEn")} /></Field>
        {([["descEn", "Full description"], ["careEn", "Fabric and care"]] as const).map(([k, l]) => <div key={k} className="sm:col-span-2"><p className="mb-1.5 text-[0.95rem] font-medium">{l}</p><RichEditor value={v[k]} onChange={(h) => set(k, h)} /></div>)}
      </div></Box>
      <Box title="Pictures and video">
        <p className="-mt-3 mb-4 text-muted">The first picture is the main one. Link a picture to a colour to show it when that colour is chosen.</p>
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{v.images.map((x, i) => (
          <li key={x.url + i} className="flex gap-3 border p-3"><span className="relative block h-28 w-22 shrink-0 bg-blush"><Img src={x.url} alt="" fill sizes="90px" className="object-cover" /></span>
            <div className="grid flex-1 gap-1.5"><Input aria-label="ALT text" placeholder="ALT text" className="min-h-9 py-1" value={x.alt} onChange={(e) => setImg(i, { alt: e.target.value })} />
              <div className="flex flex-wrap items-center"><Select aria-label="Colour" className="min-h-9 py-1" value={x.colorName ?? ""} onChange={(e) => setImg(i, { colorName: e.target.value || null })}><option value="">All colours</option>{colours.map((c) => <option key={c}>{c}</option>)}</Select><button type="button" className="p-2 disabled:opacity-30" disabled={!i} aria-label="Move earlier" onClick={() => swap(i, -1)}><ArrowLeft className="size-4" /></button><button type="button" className="p-2 disabled:opacity-30" disabled={i === v.images.length - 1} aria-label="Move later" onClick={() => swap(i, 1)}><ArrowRight className="size-4" /></button><button type="button" className="p-2 text-danger" aria-label="Remove picture" onClick={() => set("images", v.images.filter((_, n) => n !== i))}><X className="size-4" /></button></div></div></li>))}</ul>
        <Button variant="outline" className="mt-4" onClick={() => setPics(true)}><ImagePlus />Add pictures</Button>
        <MediaDialog many open={pics} onOpenChange={setPics} onPick={(l) => set("images", [...v.images, ...l.map((x) => ({ url: x.url, alt: x.alt, altSi: null, colorName: null }))])} />
        <div className="mt-6 flex max-w-xl items-end gap-3"><Field label="Video" hint="Upload an MP4, or paste a YouTube link." error={er("videoUrl")} className="flex-1"><Input {...text("videoUrl")} /></Field><Button variant="outline" className="mb-7 min-h-12" onClick={() => setVid(true)}>Library</Button></div>
        <MediaDialog kind="video" open={vid} onOpenChange={setVid} onPick={([x]) => set("videoUrl", x.url)} />
      </Box>
      <Box title="Price"><div className="grid gap-5 sm:grid-cols-3">
        <Field label="Price (Rs.)" error={er("price")}><Input inputMode="numeric" value={v.price} onChange={(e) => set("price", digits(e.target.value))} /></Field><Field label="“Was” price (Rs.)" hint="Shown crossed out. Leave empty if it isn't reduced." error={er("compareAt")}><Input inputMode="numeric" value={v.compareAt} onChange={(e) => set("compareAt", digits(e.target.value))} /></Field><Field label="Cost to you (Rs.)" hint={margin === null ? "Never shown to customers." : `Margin ${margin}%. Never shown to customers.`} error={er("cost")}><Input inputMode="numeric" value={v.cost} onChange={(e) => set("cost", digits(e.target.value))} /></Field></div></Box>
      <Box title="Colours, sizes and stock">
        <div className="mb-5 grid items-end gap-3 bg-ivory p-4 sm:grid-cols-[1fr_1fr_auto_auto]"><Field label="Colour"><Input value={gen.color} onChange={(e) => setGen({ ...gen, color: e.target.value })} placeholder="Burgundy" /></Field><Field label="Sizes, with commas"><Input value={gen.sizes} onChange={(e) => setGen({ ...gen, sizes: e.target.value })} /></Field><input type="color" aria-label="Colour swatch" className="h-12 w-14 border bg-white p-1" value={gen.hex} onChange={(e) => setGen({ ...gen, hex: e.target.value })} /><Button variant="outline" className="min-h-12" onClick={generate}><Plus />Add</Button></div>
        {er("variants") && <p className="mb-3 text-danger">{er("variants")}</p>}
        <div className="overflow-x-auto"><table className="w-full text-left [&_td]:p-1 [&_th]:px-1 [&_th]:pb-1 [&_th]:text-sm [&_th]:font-medium"><thead><tr><th>Swatch</th><th>Colour</th><th>Size</th><th>Item code</th><th>Own price</th><th>Stock</th><th>Low at</th><th>Active</th><th /></tr></thead><tbody>
          {v.variants.map((x, i) => <tr key={x.id ?? `n${i}`}><td><input type="color" aria-label="Swatch" className="h-10 w-11 border bg-white p-0.5" value={x.colorHex.toLowerCase()} onChange={(e) => { const n = x.colorName; set("variants", v.variants.map((y, k) => (k === i || (n && y.colorName === n) ? { ...y, colorHex: e.target.value } : y))); }} /></td><td><Input aria-label="Colour" className="min-h-10 min-w-28 py-1" value={x.colorName} onChange={(e) => setVar(i, { colorName: e.target.value })} /></td><td><Input aria-label="Size" className="min-h-10 min-w-20 py-1" value={x.size} onChange={(e) => setVar(i, { size: e.target.value })} aria-invalid={!!er(`variants.${i}.size`)} /></td><td><Input aria-label="Item code" placeholder="Automatic" className="min-h-10 min-w-36 py-1" value={x.sku} onChange={(e) => setVar(i, { sku: e.target.value })} /></td><td><Input aria-label="Own price" placeholder={v.price} inputMode="numeric" className="min-h-10 w-24 py-1" value={x.price} onChange={(e) => setVar(i, { price: digits(e.target.value) })} /></td><td>{x.id ? <a href={`/admin/inventory?q=${encodeURIComponent(x.sku)}`} className="link px-2">{x.stock}</a> : <Input aria-label="Opening stock" inputMode="numeric" className="min-h-10 w-20 py-1" value={x.stock} onChange={(e) => setVar(i, { stock: digits(e.target.value) })} />}</td><td><Input aria-label="Low stock level" inputMode="numeric" className="min-h-10 w-16 py-1" value={x.lowStockAt} onChange={(e) => setVar(i, { lowStockAt: digits(e.target.value) })} /></td><td className="text-center"><input type="checkbox" aria-label="Active" className="size-5 accent-burgundy" checked={x.active} onChange={(e) => setVar(i, { active: e.target.checked })} /></td><td><button type="button" className="p-2 text-danger" aria-label="Remove size" onClick={() => (!x.id || confirm("Remove this size? Its stock history goes with it.")) && set("variants", v.variants.filter((_, n) => n !== i))}><X className="size-4" /></button></td></tr>)}
        </tbody></table></div>
        <p className="mt-3 text-muted">Once a size is saved, change its stock in Inventory so that every change is recorded.</p>
      </Box>
      <Box title="Where it appears"><div className="grid gap-5 sm:grid-cols-2">
        <Field label="Categories" hint="The first one is used in the breadcrumb." error={er("categoryIds")}><Pk options={options.categories} value={v.categoryIds} onChange={(x) => set("categoryIds", x)} /></Field><Field label="Related products" hint="Leave empty to suggest similar ones automatically."><Pk options={options.products} value={v.relatedIds} onChange={(x) => set("relatedIds", x)} max={12} /></Field>
        <Field label="Tags" hint="The gift finder matches these, for example bridal, birthday or lace."><Tg value={v.tags} onChange={(x) => set("tags", x)} /></Field><Field label="Search keywords" hint="Other words customers might search for."><Tg value={v.keywords} onChange={(x) => set("keywords", x)} /></Field>
        <Field label="Size guide"><Select value={v.sizeGuideId ?? ""} onChange={(e) => set("sizeGuideId", e.target.value || null)}><option value="">None</option>{options.sizeGuides.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</Select></Field><div><Check label="Featured" checked={v.featured} onChange={(e) => set("featured", e.target.checked)} /><Check label="Show the “Best seller” label" checked={v.bestSeller} onChange={(e) => set("bestSeller", e.target.checked)} /><Check label="Can go in a custom gift box" checked={v.giftBoxOk} onChange={(e) => set("giftBoxOk", e.target.checked)} /><Check label="Free product (customers pay Rs. 0; an order of only free pieces gets free delivery)" checked={v.isFree} onChange={(e) => set("isFree", e.target.checked)} />{naughtyId && <Check label="Add to “The Naughty List”" checked={v.categoryIds.includes(naughtyId)} onChange={(e) => set("categoryIds", e.target.checked ? [...v.categoryIds.filter((c) => c !== naughtyId), naughtyId] : v.categoryIds.filter((c) => c !== naughtyId))} />}</div>
        <Field label="Status"><Select value={v.status} onChange={(e) => set("status", e.target.value as "DRAFT")}><option value="DRAFT">Draft, hidden</option><option value="ACTIVE">Live on the website</option><option value="ARCHIVED">Archived</option></Select></Field><Field label="Go live on"><Input type="datetime-local" value={v.publishedAt} onChange={(e) => set("publishedAt", e.target.value)} /></Field>
        <Field label="Web address" className="sm:col-span-2" hint={`/product/${slug || "…"}${id ? ". The old address will redirect here." : ""}`} error={er("slug")}><Input {...text("slug")} placeholder={slugify(v.nameEn)} onBlur={() => v.slug && set("slug", slugify(v.slug))} /></Field>
      </div></Box>
      <Box title="Search engines and sharing"><SeoPanel value={v.seo} onChange={(x) => set("seo", x)} name={v.nameEn} slug={slug} path={`/product/${slug}`} body={v.descEn} summary={v.shortEn} image={v.images[0]?.url} imageAlt={v.images[0]?.alt ?? ""} siteUrl={siteUrl} suffix={suffix} /></Box>
      <div className="sticky bottom-0 z-20 flex flex-wrap items-center gap-3 border-t bg-ivory py-4"><Button type="submit" disabled={busy}>{busy ? "Saving" : "Save product"}</Button>{dirty && <span className="text-muted">You have unsaved changes</span>}
        {id && <div className="ml-auto flex gap-1"><Button variant="ghost" disabled={busy} onClick={() => start(async () => { const r = await duplicateProduct(id); if (r.ok) { toast.success("Copied as a draft"); router.push(`/admin/products/${r.id}`); } else toast.error(r.error); })}>Duplicate</Button><Button variant="ghost" className="text-danger" disabled={busy} onClick={() => confirm("Delete this product for good? Past orders keep its name and price. To hide it instead, set the status to Archived.") && start(async () => { const r = await deleteProduct(id); if (!r.ok) { toast.error(r.error); return; } saved(); toast.success("Deleted"); router.push("/admin/products"); router.refresh(); })}>Delete</Button></div>}</div>
    </form>
  );
}
type A = { id?: string };
const Pk = (p: A & React.ComponentProps<typeof Picker>) => <Picker {...p} />;
const Tg = (p: A & React.ComponentProps<typeof TagsInput>) => <TagsInput {...p} />;
