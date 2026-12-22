"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Menu, Search } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Emblem } from "@/components/store/emblem";
import type { AdminResult } from "@/server/actions/admin";
import { logout } from "@/server/actions/store";
import { cn } from "@/lib/utils";

/** Runs an admin action, reports the outcome and reloads the data on the page. */
export function useAct() {
  const router = useRouter();
  const [busy, start] = useTransition();
  const act = (fn: () => Promise<AdminResult>, done?: string, then?: (r: AdminResult & { ok: true }) => void) =>
    start(async () => {
      const r = await fn().catch((): AdminResult => ({ ok: false, error: "The connection dropped. Please try again." }));
      if (!r.ok) { toast.error(r.error); return; }
      if (done) toast.success(done);
      then?.(r);
      router.refresh();
    });
  return { busy, act };
}
export function ActButton({ run, done, ask, children, ...p }: { run: () => Promise<AdminResult>; done?: string; ask?: string } & Omit<React.ComponentProps<typeof Button>, "onClick">) {
  const { busy, act } = useAct();
  return <Button {...p} disabled={busy || p.disabled} onClick={() => (!ask || confirm(ask)) && act(run, done)}>{children}</Button>;
}

export type NavGroup = { label: string; items: { href: string; label: string; count?: number }[] };
function Links({ groups, onGo }: { groups: NavGroup[]; onGo?: () => void }) {
  const path = usePathname();
  const on = (h: string) => (h === "/admin" ? path === h : path === h || path.startsWith(h + "/"));
  return (
    <nav aria-label="Admin" className="grid gap-5">
      {groups.map((g) => <div key={g.label}><h2 className="px-3 pb-1 text-sm text-gold/75">{g.label}</h2><ul>{g.items.map((i) => <li key={i.href}><Link href={i.href} onClick={onGo} aria-current={on(i.href) ? "page" : undefined} className="flex min-h-9 items-center justify-between px-3 text-[0.98rem] text-ivory/90 hover:bg-white/10 aria-[current=page]:bg-gold aria-[current=page]:text-wine">{i.label}{!!i.count && <span className="rounded-full bg-gold px-2 text-sm text-wine">{i.count}</span>}</Link></li>)}</ul></div>)}
    </nav>
  );
}
export function Side({ groups, name, role }: { groups: NavGroup[]; name: string; role: string }) {
  const [open, setOpen] = useState(false);
  const foot = <div className="mt-6 border-t border-gold/25 px-3 pt-4 text-[0.95rem]"><p>{name}</p><p className="text-gold/75">{role}</p><div className="mt-2 flex gap-4"><a className="link" href="/">View shop</a><button className="link" onClick={async () => { await logout(); location.href = "/admin/login"; }}>Sign out</button></div></div>;
  return (
    <>
      <header className="on-dark sticky top-0 z-30 flex h-14 items-center gap-3 bg-burgundy px-3 text-gold lg:hidden">
        <Dialog open={open} onOpenChange={setOpen}><DialogTrigger aria-label="Menu" className="grid size-11 place-items-center"><Menu /></DialogTrigger><DialogContent side="left" title="Menu" className="on-dark bg-burgundy text-ivory [&_button:hover]:bg-white/10"><Links groups={groups} onGo={() => setOpen(false)} />{foot}</DialogContent></Dialog>
        <Emblem className="h-6 w-auto" /><span className="font-display tracking-[0.12em]">MIVAYRA</span>
      </header>
      <aside className="on-dark sticky top-0 hidden h-dvh w-60 shrink-0 overflow-y-auto bg-burgundy px-2 py-5 text-ivory lg:block"><Link href="/admin" className="mb-6 flex items-center gap-3 px-3 text-gold"><Emblem className="h-7 w-auto" /><span className="font-display text-lg tracking-[0.12em]">MIVAYRA</span></Link><Links groups={groups} />{foot}</aside>
    </>
  );
}
export function SearchBox({ placeholder }: { placeholder: string }) {
  const router = useRouter(), path = usePathname(), q = useSearchParams();
  return <form role="search" className="relative max-w-sm flex-1" onSubmit={(e) => { e.preventDefault(); const n = new URLSearchParams(q); const v = String(new FormData(e.currentTarget).get("q")); if (v) n.set("q", v); else n.delete("q"); n.delete("page"); router.push(`${path}?${n}`); }}><Search className="absolute left-3 top-3 size-4 text-muted" /><input name="q" type="search" defaultValue={q.get("q") ?? ""} placeholder={placeholder} aria-label={placeholder} className="field min-h-10 py-1.5 pl-9" /></form>;
}
export function Tabs({ name, options }: { name: string; options: { value: string; label: string; count?: number }[] }) {
  const path = usePathname(), q = useSearchParams(), now = q.get(name) ?? "";
  const url = (v: string) => { const n = new URLSearchParams(q); if (v) n.set(name, v); else n.delete(name); n.delete("page"); return `${path}?${n}`; };
  return <nav aria-label="Filter" className="flex flex-wrap gap-1">{options.map((o) => <Link key={o.value} href={url(o.value)} aria-current={now === o.value ? "page" : undefined} className="inline-flex min-h-9 items-center px-3 hover:bg-blush aria-[current=page]:bg-burgundy aria-[current=page]:text-gold">{o.label}{o.count !== undefined && <span className="ml-1.5 opacity-70">{o.count}</span>}</Link>)}</nav>;
}
export function Pager({ page, pages }: { page: number; pages: number }) {
  const path = usePathname(), q = useSearchParams();
  if (pages < 2) return null;
  const url = (p: number) => { const n = new URLSearchParams(q); n.set("page", String(p)); return `${path}?${n}`; };
  return <nav aria-label="Pages" className="mt-5 flex items-center justify-end gap-3">{page > 1 && <Link className={buttonVariants({ variant: "outline", size: "sm" })} href={url(page - 1)}>Previous</Link>}<span>Page {page} of {pages}</span>{page < pages && <Link className={buttonVariants({ variant: "outline", size: "sm" })} href={url(page + 1)}>Next</Link>}</nav>;
}
export function RangePicker({ from, to }: { from: string; to: string }) {
  const router = useRouter(), path = usePathname();
  const q = useSearchParams();
  const go = (f: string, t: string) => { const n = new URLSearchParams(q); n.set("from", f); n.set("to", t); router.push(`${path}?${n}`); };
  const back = (n: number) => { const t = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Colombo" }).format(new Date()); const f = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Colombo" }).format(new Date(Date.now() - (n - 1) * 86_400_000)); go(f, t); };
  return <div className="flex flex-wrap items-center gap-2">{[["Today", 1], ["7 days", 7], ["30 days", 30], ["90 days", 90]].map(([l, n]) => <Button key={l} size="sm" variant="subtle" onClick={() => back(n as number)}>{l}</Button>)}<input aria-label="From" type="date" className="field min-h-9 w-auto py-1" value={from} max={to} onChange={(e) => e.target.value && go(e.target.value, to)} /><span>to</span><input aria-label="To" type="date" className="field min-h-9 w-auto py-1" value={to} min={from} onChange={(e) => e.target.value && go(from, e.target.value)} /></div>;
}

/** Daily bars with a tooltip that also works from the keyboard. One series, so one colour and no legend. */
export function BarChart({ data, label, format = "money" }: { data: { day: string; value: number; extra: string }[]; label: string; format?: "money" | "count" }) {
  const [hot, setHot] = useState<number | null>(null);
  const W = 720, H = 220, L = 64, B = 26, T = 12;
  const raw = Math.max(...data.map((d) => d.value), 1), mag = 10 ** Math.floor(Math.log10(raw)), top = ([1, 2, 2.5, 5, 10].find((m) => m * mag >= raw) ?? 10) * mag;
  const step = (W - L) / data.length, bw = Math.max(1.5, Math.min(26, step - 2)), y = (v: number) => T + (H - T - B) * (1 - v / top);
  const f = (v: number) => (format === "money" ? `Rs. ${v.toLocaleString("en-LK")}` : v.toLocaleString("en-LK"));
  const short = (v: number) => (v >= 1e6 ? `${+(v / 1e6).toFixed(1)}m` : v >= 1000 ? `${+(v / 1000).toFixed(1)}k` : String(v));
  const day = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  const every = Math.ceil(data.length / 7), h = hot === null ? null : data[hot];
  return (
    <figure className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label={label} className="w-full" onPointerLeave={() => setHot(null)}>
        {[0, 0.5, 1].map((k) => <g key={k}><line x1={L} x2={W} y1={y(top * k)} y2={y(top * k)} stroke="#e6d6cd" /><text x={L - 8} y={y(top * k) + 4} textAnchor="end" fontSize="12" fill="#6d5f62">{short(top * k)}</text></g>)}
        {data.map((d, i) => { const x = L + i * step + (step - bw) / 2, r = Math.min(4, bw / 2, H - B - y(d.value)); return (
          <g key={d.day} tabIndex={0} role="img" aria-label={`${day(d.day)}: ${f(d.value)}, ${d.extra}`} onPointerEnter={() => setHot(i)} onFocus={() => setHot(i)} onBlur={() => setHot(null)} className="outline-none">
            <rect x={L + i * step} y={T} width={step} height={H - T - B} fill={hot === i ? "#f5e6df" : "transparent"} />
            {d.value > 0 && <path d={`M${x} ${H - B}V${y(d.value) + r}q0 ${-r} ${r} ${-r}h${bw - 2 * r}q${r} 0 ${r} ${r}V${H - B}Z`} fill="#7a1c3d" />}
            {i % every === 0 && <text x={L + (i + 0.5) * step} y={H - 8} textAnchor="middle" fontSize="12" fill="#6d5f62">{day(d.day)}</text>}
          </g>); })}
      </svg>
      {h && hot !== null && <div aria-hidden className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 whitespace-nowrap bg-charcoal px-3 py-2 text-sm text-ivory shadow-lg" style={{ left: `${Math.min(88, Math.max(14, ((L + (hot + 0.5) * step) / W) * 100))}%` }}><strong className="font-medium">{f(h.value)}</strong><br />{day(h.day)}, {h.extra}</div>}
    </figure>
  );
}
export function LoginBox({ children }: { children: React.ReactNode }) { return <div className={cn("on-dark grid min-h-dvh place-items-center bg-wine p-5")}>{children}</div>; }
