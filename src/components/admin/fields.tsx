"use client";
import { useId, useState } from "react";
import { Check as Tick, ChevronDown, ChevronUp, CircleAlert, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Check, Field as Wrap, Input, Textarea } from "@/components/ui/form";
import { ImageField } from "./media";
import { seoChecklist, type SeoData } from "@/lib/seo-score";
import type { RowColumn } from "@/admin/types";
import { cn, stripHtml } from "@/lib/utils";

export type Option = { id: string; label: string };
export function TagsInput({ id, value, onChange }: { id?: string; value: string[]; onChange: (v: string[]) => void }) {
  const [t, setT] = useState("");
  const add = (s: string) => { const n = s.split(",").map((x) => x.trim()).filter((x) => x && !value.includes(x)); if (n.length) onChange([...value, ...n]); setT(""); };
  return <div className="flex min-h-12 flex-wrap items-center gap-1.5 border border-[#cdb9af] bg-white p-2 focus-within:border-burgundy">{value.map((v) => <span key={v} className="flex items-center bg-blush pl-2">{v}<button type="button" aria-label={`Remove ${v}`} className="grid size-8 place-items-center" onClick={() => onChange(value.filter((x) => x !== v))}><X className="size-3.5" /></button></span>)}<input id={id} value={t} onChange={(e) => (e.target.value.includes(",") ? add(e.target.value) : setT(e.target.value))} onBlur={() => add(t)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(t); } if (e.key === "Backspace" && !t) onChange(value.slice(0, -1)); }} placeholder={value.length ? "" : "Type and press Enter"} className="min-w-32 flex-1 px-1 py-1 outline-none" /></div>;
}
/** Picker for one or many records, in a chosen order. Clicking the box lists every choice; typing narrows the list. */
export function Picker({ id, options, value, onChange, max = 50 }: { id?: string; options: Option[]; value: string[]; onChange: (v: string[]) => void; max?: number }) {
  const [q, setQ] = useState(""), [open, setOpen] = useState(false), list = useId();
  const found = open ? options.filter((o) => !value.includes(o.id) && (!q || o.label.toLowerCase().includes(q.toLowerCase()))).slice(0, 100) : [];
  const pick = (o: Option) => { onChange([...value, o.id]); setQ(""); };
  return (
    <div>
      {value.length > 0 && <ul className="mb-2 grid gap-1">{value.map((v) => <li key={v} className="flex items-center justify-between bg-blush pl-3">{options.find((o) => o.id === v)?.label ?? "No longer exists"}<button type="button" aria-label="Remove" className="grid size-10 place-items-center" onClick={() => onChange(value.filter((x) => x !== v))}><X className="size-4" /></button></li>)}</ul>}
      {value.length < max && (
        <div className="relative">
          <Input id={id} value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onBlur={() => setOpen(false)} onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); if (e.key === "Enter") { e.preventDefault(); if (found[0]) pick(found[0]); } }} placeholder="Click to choose, or type to search" autoComplete="off" role="combobox" aria-expanded={found.length > 0} aria-controls={list} className="pr-10" />
          <ChevronDown aria-hidden className={cn("pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted transition-transform", open && "rotate-180")} />
          {open && (
            <ul id={list} role="listbox" className="absolute inset-x-0 top-full z-20 max-h-72 overflow-y-auto border bg-white shadow-lg">
              {found.length ? found.map((o) => (
                <li key={o.id} role="option" aria-selected={false}>
                  {/* mousedown keeps focus in the box, so the list stays open for picking several */}
                  <button type="button" tabIndex={-1} className="w-full px-3 py-2.5 text-left hover:bg-blush" onMouseDown={(e) => e.preventDefault()} onClick={() => pick(o)}>{o.label}</button>
                </li>
              )) : <li className="px-3 py-2.5 text-muted">{q ? "Nothing matches." : "Everything is already chosen."}</li>}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
export function RowsInput({ columns, value, onChange }: { columns: RowColumn[]; value: Record<string, unknown>[]; onChange: (v: Record<string, unknown>[]) => void }) {
  const set = (i: number, k: string, v: string) => onChange(value.map((r, n) => (n === i ? { ...r, [k]: v } : r)));
  const move = (i: number, d: number) => { const n = [...value]; [n[i], n[i + d]] = [n[i + d], n[i]]; onChange(n); };
  return (
    <div className="overflow-x-auto"><table className="w-full text-left"><thead><tr>{columns.map((c) => <th key={c.name} scope="col" className="px-1 pb-1 text-sm font-medium">{c.label}</th>)}<th><span className="sr-only">Actions</span></th></tr></thead>
      <tbody>{value.map((r, i) => <tr key={i}>{columns.map((c) => <td key={c.name} className="p-1"><Input aria-label={`${c.label}, row ${i + 1}`} inputMode={c.type === "number" ? "numeric" : undefined} className={c.type === "number" ? "min-w-16" : "min-w-32"} value={String(r[c.name] ?? "")} onChange={(e) => set(i, c.name, c.type === "number" ? e.target.value.replace(/[^\d.]/g, "") : e.target.value)} /></td>)}<td className="whitespace-nowrap p-1"><button type="button" className="p-2 disabled:opacity-30" disabled={!i} aria-label="Move up" onClick={() => move(i, -1)}><ChevronUp className="size-4" /></button><button type="button" className="p-2 disabled:opacity-30" disabled={i === value.length - 1} aria-label="Move down" onClick={() => move(i, 1)}><ChevronDown className="size-4" /></button><button type="button" className="p-2 text-danger" aria-label="Remove row" onClick={() => onChange(value.filter((_, n) => n !== i))}><X className="size-4" /></button></td></tr>)}</tbody></table>
      <Button size="sm" variant="outline" className="mt-2" onClick={() => onChange([...value, Object.fromEntries(columns.map((c) => [c.name, ""]))])}><Plus />Add row</Button></div>
  );
}

export function SeoPanel({ value, onChange, name, slug, path, body, summary, image, imageAlt, siteUrl, suffix }: { value: SeoData; onChange: (v: SeoData) => void; name: string; slug?: string; path: string; body?: string; summary?: string; image?: string; imageAlt?: string; siteUrl: string; suffix: string }) {
  const lang = "En";
  const set = (k: keyof SeoData, v: string | boolean) => onChange({ ...value, [k]: v });
  const checks = seoChecklist({ seo: { ...value, titleEn: value.titleEn || (name ? name + suffix : "") }, name, slug, body, image, imageAlt });
  const good = checks.filter((c) => c.ok).length;
  const title = value[`title${lang}`] || (name ? name + suffix : "Page title"), desc = value[`desc${lang}`] || stripHtml(summary ?? body ?? "").slice(0, 158) || "Google will choose some text from the page.";
  const count = (s = "", a: number, z: number) => `${s.length} characters. Aim for ${a}–${z}.`;
  return (
    <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
      <div className="grid content-start gap-4">
        <Wrap label="SEO title" hint={count(value[`title${lang}`], 25, 60)}><Input value={value[`title${lang}`] ?? ""} placeholder={title} onChange={(e) => set(`title${lang}`, e.target.value)} /></Wrap>
        <Wrap label="Meta description" hint={count(value[`desc${lang}`], 80, 160)}><Textarea rows={3} value={value[`desc${lang}`] ?? ""} onChange={(e) => set(`desc${lang}`, e.target.value)} /></Wrap>
        <Wrap label="Target keywords" hint="Most important first, with commas between them."><Input value={value.keywords ?? ""} onChange={(e) => set("keywords", e.target.value)} /></Wrap>
        <Wrap label="Canonical address" hint="Only fill this in when the page repeats another page. Leave empty otherwise."><Input value={value.canonical ?? ""} onChange={(e) => set("canonical", e.target.value)} placeholder={path} /></Wrap>
        <div><p className="mb-1.5 text-[0.95rem] font-medium">Social sharing image</p><ImageField value={value.ogImage ?? ""} onChange={(v) => set("ogImage", v)} /><p className="mt-1 text-sm text-muted">1200 × 630 pixels works best. The main image is used if this is empty.</p></div>
        <Check label="Hide this page from search engines" checked={!!value.noindex} onChange={(e) => set("noindex", e.target.checked)} />
      </div>
      <div className="grid content-start gap-5">
        <div className="border bg-white p-4 [font-family:Arial,sans-serif]"><p className="mb-2 text-sm text-muted">Search preview</p><p className="truncate text-sm text-[#202124]">{siteUrl}{path}</p><p className="line-clamp-1 text-xl text-[#1a0dab]">{title.length > 62 ? title.slice(0, 60) + "…" : title}</p><p className="line-clamp-2 text-sm text-[#4d5156]">{desc.length > 160 ? desc.slice(0, 158) + "…" : desc}</p></div>
        <div className="border p-4"><p className="font-medium">SEO checklist: {good} of {checks.length}</p><progress value={good} max={checks.length} aria-label="SEO score" className="mt-2 h-1.5 w-full appearance-none [&::-moz-progress-bar]:bg-ok [&::-webkit-progress-bar]:bg-blush [&::-webkit-progress-value]:bg-ok" />
          <ul className="mt-3 grid gap-2">{checks.map((c) => <li key={c.label} className="flex gap-2">{c.ok ? <Tick className="mt-1 size-4 shrink-0 text-ok" aria-label="Done" /> : <CircleAlert className="mt-1 size-4 shrink-0 text-[#9a6a10]" aria-label="To do" />}<span className={cn(c.ok && "text-muted")}>{c.label}{!c.ok && <span className="block text-sm text-muted">{c.hint}</span>}</span></li>)}</ul></div>
      </div>
    </div>
  );
}
