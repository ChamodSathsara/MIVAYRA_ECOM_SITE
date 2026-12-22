"use client";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Check, Field as Wrap, Input, Select, Textarea } from "@/components/ui/form";
import { deleteResource, saveResource } from "@/server/actions/admin";
import { ImageField } from "./media";
import { Picker, RowsInput, SeoPanel, TagsInput, type Option } from "./fields";
import type { Field } from "@/admin/types";
import type { SeoData } from "@/lib/seo-score";
import { cn, slugify } from "@/lib/utils";

const RichEditor = dynamic(() => import("./editor").then((m) => m.RichEditor), { ssr: false, loading: () => <div className="min-h-56 border bg-white" /> });
/** Warns before leaving with unsaved changes. */
export function useDirty(value: unknown) {
  const first = useRef(JSON.stringify(value));
  const dirty = JSON.stringify(value) !== first.current;
  const off = useRef(false);
  useEffect(() => { const h = (e: BeforeUnloadEvent) => { if (dirty && !off.current) e.preventDefault(); }; addEventListener("beforeunload", h); return () => removeEventListener("beforeunload", h); }, [dirty]);
  return { dirty, saved: () => { first.current = JSON.stringify(value); off.current = true; } };
}

export function ResourceForm({ resourceKey, id, fields, initial, relations, one, title, path, fixedPath, fixed, siteUrl, suffix }: { resourceKey: string; id: string | null; fields: Field[]; initial: Record<string, unknown>; relations: Record<string, Option[]>; one: string; title: string; path?: string; fixedPath?: string; fixed?: boolean; siteUrl: string; suffix: string }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [busy, start] = useTransition();
  const { dirty, saved } = useDirty(v);
  const set = (k: string, x: unknown) => setV((o) => ({ ...o, [k]: x }));
  const s = (k: string) => String(v[k] ?? "");
  const control = (f: Field) => {
    const common = { label: f.label, hint: f.help, error: errs[f.name] };
    switch (f.type) {
      case "text": return <Wrap {...common}><Input value={s(f.name)} onChange={(e) => set(f.name, e.target.value)} lang={f.name.endsWith("Si") ? "si" : undefined} /></Wrap>;
      case "textarea": return <Wrap {...common}><Textarea value={s(f.name)} onChange={(e) => set(f.name, e.target.value)} lang={f.name.endsWith("Si") ? "si" : undefined} /></Wrap>;
      case "int": case "money": return <Wrap {...common}><Input inputMode="numeric" value={s(f.name)} onChange={(e) => set(f.name, e.target.value.replace(/[^\d]/g, ""))} /></Wrap>;
      case "date": return <Wrap {...common}><Input type="date" value={s(f.name)} onChange={(e) => set(f.name, e.target.value)} /></Wrap>;
      case "datetime": return <Wrap {...common}><Input type="datetime-local" value={s(f.name)} onChange={(e) => set(f.name, e.target.value)} /></Wrap>;
      case "slug": return <Wrap {...common} hint={path ? `${path}${slugify(s(f.name) || s(f.from)) || "…"}${id ? ". The old address will redirect here." : ""}` : f.help}><Input value={s(f.name)} placeholder={slugify(s(f.from))} onChange={(e) => set(f.name, e.target.value)} onBlur={() => v[f.name] && set(f.name, slugify(s(f.name)))} /></Wrap>;
      case "select": return <Wrap {...common}><Select value={s(f.name)} onChange={(e) => set(f.name, e.target.value)}><option value="">Choose…</option>{f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Select></Wrap>;
      case "relation": return <Wrap {...common}><Select value={s(f.name)} onChange={(e) => set(f.name, e.target.value)}><option value="">None</option>{(relations[f.source] ?? []).filter((o) => !(f.name === "parentId" && o.id === id)).map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</Select></Wrap>;
      case "relations": return <Wrap {...common}><Pk options={relations[f.source] ?? []} value={(v[f.name] as string[]) ?? []} onChange={(x) => set(f.name, x)} /></Wrap>;
      case "tags": return <Wrap {...common}><Tg value={(v[f.name] as string[]) ?? []} onChange={(x) => set(f.name, x)} /></Wrap>;
      case "color": return <Wrap {...common}><Cl value={s(f.name)} onChange={(x) => set(f.name, x)} /></Wrap>;
      case "image": return <Wrap {...common}><Im value={s(f.name)} onChange={(x) => set(f.name, x)} /></Wrap>;
      case "html": return <Wrap {...common}><Ed value={s(f.name)} onChange={(x) => set(f.name, x)} /></Wrap>;
      case "bool": return <Check label={f.label} hint={f.help} checked={!!v[f.name]} onChange={(e) => set(f.name, e.target.checked)} />;
      case "checks": { const cur = (v[f.name] as string[]) ?? []; return <fieldset><legend className="mb-1 flex w-full items-center gap-4 font-medium">{f.label}<button type="button" className="link text-sm font-normal" onClick={() => set(f.name, cur.length === f.options.length ? [] : f.options.map((o) => o.value))}>{cur.length === f.options.length ? "Clear all" : "Choose all"}</button></legend><div className="grid gap-x-4 sm:grid-cols-2 lg:grid-cols-3">{f.options.map((o) => <Check key={o.value} className="min-h-9 py-1" label={o.label} checked={cur.includes(o.value)} onChange={(e) => set(f.name, e.target.checked ? [...cur, o.value] : cur.filter((x) => x !== o.value))} />)}</div></fieldset>; }
      case "rows": return <fieldset><legend className="mb-2 font-medium">{f.label}</legend><RowsInput columns={f.columns} value={(v[f.name] as Record<string, unknown>[]) ?? []} onChange={(x) => set(f.name, x)} />{errs[f.name] && <p className="text-sm text-danger">{errs[f.name]}</p>}</fieldset>;
      case "seo": { const slugF = fields.find((x) => x.type === "slug"), img = fields.find((x) => x.type === "image"); const slug = slugF && slugF.type === "slug" ? slugify(s(slugF.name) || s(slugF.from)) : undefined; return <section className="border-t pt-6"><h2 className="mb-4 font-display text-xl">Search engines and sharing</h2><SeoPanel value={(v.seo as SeoData) ?? {}} onChange={(x) => set("seo", x)} name={s(title)} slug={slug} path={fixedPath ?? (path ?? "/") + (slug ?? "")} body={fields.some((x) => x.name === "contentEn") ? s("contentEn") : fields.some((x) => x.name === "descEn") ? s("descEn") : undefined} summary={s("excerptEn") || undefined} image={img ? s(img.name) : undefined} imageAlt={fields.some((x) => /Alt$/.test(x.name)) ? s(fields.find((x) => /Alt$/.test(x.name))!.name) : undefined} siteUrl={siteUrl} suffix={suffix} /></section>; }
    }
  };
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); start(async () => {
      const r = await saveResource(resourceKey, id, v).catch(() => null);
      if (!r?.ok) { setErrs(r?.fields ?? {}); toast.error(r?.error ?? "The connection dropped. Please try again."); setTimeout(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), 30); return; }
      saved(); setErrs({}); toast.success("Saved");
      if (!id) router.push(`/admin/r/${resourceKey}`);
      router.refresh();
    }); }}>
      <div className="grid gap-5 border bg-white p-5 sm:grid-cols-2 sm:p-7">{fields.map((f) => <div key={f.name} className={cn(!f.half && "sm:col-span-2")}>{control(f)}</div>)}</div>
      <div className="sticky bottom-0 z-20 -mx-1 flex items-center gap-3 border-t bg-ivory px-1 py-4"><Button type="submit" disabled={busy}>{busy ? "Saving" : "Save"}</Button><Button variant="ghost" onClick={() => (!dirty || confirm("Leave without saving your changes?")) && router.push(`/admin/r/${resourceKey}`)}>Back</Button>{dirty && <span className="text-muted">You have unsaved changes</span>}
        {id && !fixed && <Button variant="ghost" className="ml-auto text-danger" onClick={() => confirm(`Delete this ${one}? This can't be undone.`) && start(async () => { const r = await deleteResource(resourceKey, id); if (!r.ok) { toast.error(r.error); return; } saved(); toast.success("Deleted"); router.push(`/admin/r/${resourceKey}`); router.refresh(); })}>Delete</Button>}</div>
    </form>
  );
}
// Thin wrappers so that Field can hand the label's id to custom controls.
type A = { id?: string; "aria-describedby"?: string; "aria-invalid"?: boolean };
const Pk = (p: A & React.ComponentProps<typeof Picker>) => <Picker {...p} />;
const Tg = (p: A & React.ComponentProps<typeof TagsInput>) => <TagsInput {...p} />;
const Im = (p: A & React.ComponentProps<typeof ImageField>) => <ImageField id={p.id} value={p.value} onChange={p.onChange} />;
const Ed = (p: A & { value: string; onChange: (v: string) => void }) => <RichEditor id={p.id} value={p.value} onChange={p.onChange} />;
const Cl = (p: A & { value: string; onChange: (v: string) => void }) => <div className="flex gap-2"><input type="color" id={p.id} value={/^#[0-9a-f]{6}$/i.test(p.value) ? p.value : "#e9cf96"} onChange={(e) => p.onChange(e.target.value)} className="h-12 w-14 border bg-white p-1" /><Input aria-label="Colour code" value={p.value} onChange={(e) => p.onChange(e.target.value)} placeholder="#E9CF96" /></div>;
