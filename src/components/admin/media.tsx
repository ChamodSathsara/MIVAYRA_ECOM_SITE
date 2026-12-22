"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ImagePlus, Upload } from "lucide-react";
import { Img } from "@/components/image";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/form";
import { listMedia, registerMedia, uploadTicket } from "@/server/actions/admin";
import { shrink } from "@/components/store/reviews";

export async function uploadFile(file: File): Promise<string> {
  const isVideo = file.type.startsWith("video/");
  const ready = isVideo ? file : file.size > 4_000_000 ? await shrink(file, 2800) : file;
  const ticket = await uploadTicket();
  const fd = new FormData();
  fd.set("file", ready);
  if (!ticket) {
    const r = await (await fetch("/api/admin/upload", { method: "POST", body: fd })).json();
    if (!r.ok) throw new Error(r.error);
    return r.url;
  }
  for (const [k, v] of Object.entries({ api_key: ticket.apiKey, timestamp: ticket.timestamp, folder: ticket.folder, signature: ticket.signature })) fd.set(k, String(v));
  const res = await fetch(`https://api.cloudinary.com/v1_1/${ticket.cloudName}/${isVideo ? "video" : "image"}/upload`, { method: "POST", body: fd });
  const j = await res.json();
  if (!res.ok) throw new Error(j.error?.message ?? "The upload failed.");
  await registerMedia({ url: j.secure_url, key: `cld:${j.public_id}.${j.format}`, kind: isVideo ? "video" : "image", width: j.width, height: j.height });
  return j.secure_url;
}

/** Picks files from the library or uploads new ones. */
export function MediaDialog({ open, onOpenChange, onPick, kind = "image", many }: { open: boolean; onOpenChange: (o: boolean) => void; onPick: (urls: { url: string; alt: string }[]) => void; kind?: "image" | "video"; many?: boolean }) {
  const [list, setList] = useState<{ id: string; url: string; alt: string }[]>([]);
  const [q, setQ] = useState(""), [more, setMore] = useState(false), [busy, setBusy] = useState(false), [sel, setSel] = useState<{ url: string; alt: string }[]>([]);
  const file = useRef<HTMLInputElement>(null);
  const load = useCallback(async (skip: number) => { const r = await listMedia(kind, q, skip).catch(() => []); setList((l) => (skip ? [...l, ...r] : r)); setMore(r.length === 40); }, [kind, q]);
  useEffect(() => { if (!open) return; setSel([]); const id = setTimeout(() => load(0), 200); return () => clearTimeout(id); }, [open, load]);
  const done = (x: { url: string; alt: string }[]) => { onPick(x); onOpenChange(false); };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={kind === "video" ? "Choose a video" : many ? "Choose pictures" : "Choose a picture"} className="w-[min(56rem,96vw)]">
        <div className="mb-4 flex flex-wrap gap-3">
          <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or ALT text" className="max-w-xs" />
          <input ref={file} type="file" hidden multiple={many} accept={kind === "video" ? "video/mp4,video/webm" : "image/jpeg,image/png,image/webp,image/avif"} onChange={async (e) => {
            setBusy(true); const urls: { url: string; alt: string }[] = [];
            for (const f of Array.from(e.target.files ?? [])) await uploadFile(f).then((url) => urls.push({ url, alt: "" }), (x: Error) => toast.error(`${f.name}: ${x.message}`));
            setBusy(false); if (urls.length) done(urls);
          }} />
          <Button disabled={busy} onClick={() => file.current?.click()} className="min-h-12"><Upload />{busy ? "Uploading" : "Upload"}</Button>
          {many && sel.length > 0 && <Button variant="gold" className="min-h-12" onClick={() => done(sel)}>Add {sel.length}</Button>}
        </div>
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-6">{list.map((m) => { const on = sel.some((s) => s.url === m.url); return <li key={m.id}><button type="button" aria-pressed={on} aria-label={m.alt || m.url.split("/").pop()} onClick={() => (many ? setSel(on ? sel.filter((s) => s.url !== m.url) : [...sel, m]) : done([m]))} className="relative block aspect-square w-full overflow-hidden bg-blush aria-pressed:outline-3 aria-pressed:outline-burgundy">{kind === "video" ? <video src={m.url} preload="metadata" className="size-full object-cover" /> : <Img src={m.url} alt="" fill sizes="140px" className="object-cover" />}</button></li>; })}</ul>
        {!list.length && <p className="py-8 text-center text-muted">Nothing here yet. Upload your first file.</p>}
        {more && <Button variant="outline" className="mt-4" onClick={() => load(list.length)}>Show more</Button>}
      </DialogContent>
    </Dialog>
  );
}
export function ImageField({ id, value, onChange }: { id?: string; value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  return <div className="flex items-center gap-3"><button type="button" id={id} onClick={() => setOpen(true)} className="relative grid size-24 place-items-center overflow-hidden border border-dashed border-[#b99f93] bg-ivory text-muted hover:border-burgundy" aria-label={value ? "Change picture" : "Choose a picture"}>{value ? <Img src={value} alt="" fill sizes="96px" className="object-cover" /> : <ImagePlus />}</button><div className="grid gap-1"><Button size="sm" variant="outline" onClick={() => setOpen(true)}>{value ? "Change" : "Choose"}</Button>{value && <Button size="sm" variant="ghost" onClick={() => onChange("")}>Remove</Button>}</div><MediaDialog open={open} onOpenChange={setOpen} onPick={(x) => onChange(x[0].url)} /></div>;
}
