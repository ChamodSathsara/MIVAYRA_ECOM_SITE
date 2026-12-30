"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ChevronDown, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { confirmPayment, createStaffOrder, giveRefund, handleReturn, rejectSlip, saveOrderNote, setOrderStatus } from "@/server/actions/admin";
import { ActButton, useAct } from "./kit";
import { DISTRICTS, money } from "@/lib/utils";
import type { OrderStatus } from "@/generated/prisma/enums";

const DO: Record<string, string> = { CONFIRMED: "Confirm order", PACKED: "Mark as packed", SHIPPED: "Mark as sent", DELIVERED: "Mark as delivered", CANCELLED: "Cancel order" };
export function StatusPanel({ id, next, courier, trackingNo }: { id: string; next: OrderStatus[]; courier: string; trackingNo: string }) {
  const { busy, act } = useAct();
  const [note, setNote] = useState(""), [c, setC] = useState(courier), [n, setN] = useState(trackingNo);
  if (!next.length) return <p className="text-muted">This order is closed.</p>;
  return <div className="grid gap-3">{next.includes("SHIPPED") && <><Field label="Courier"><Input value={c} onChange={(e) => setC(e.target.value)} /></Field><Field label="Tracking number"><Input value={n} onChange={(e) => setN(e.target.value)} /></Field></>}<Field label="Note (optional)" hint="The customer can't see this."><Input value={note} onChange={(e) => setNote(e.target.value)} /></Field><div className="flex flex-wrap gap-2">{next.map((s) => <Button key={s} disabled={busy} variant={s === "CANCELLED" ? "ghost" : "default"} className={s === "CANCELLED" ? "text-danger" : ""} onClick={() => (s !== "CANCELLED" || confirm("Cancel this order? Its pieces go back into stock. This can't be undone.")) && act(() => setOrderStatus(id, s, { note, courier: c, trackingNo: n }), "Order updated", () => setNote(""))}>{DO[s]}</Button>)}</div></div>;
}
export function PaymentPanel({ id, status, left, slipId, canPay }: { id: string; status: string; left: number; slipId: string | null; canPay: boolean }) {
  const { busy, act } = useAct();
  const [ref, setRef] = useState(""), [amt, setAmt] = useState(String(left)), [how, setHow] = useState("Bank transfer"), [why, setWhy] = useState(""), [open, setOpen] = useState(false);
  return (
    <div className="grid gap-3">
      {slipId && <a href={`/api/admin/slip?id=${slipId}`} target="_blank" rel="noreferrer" className="link text-burgundy">Open the payment slip</a>}
      {canPay && ["UNPAID", "REVIEW", "FAILED"].includes(status) && <><Field label="Payment reference (optional)"><Input value={ref} onChange={(e) => setRef(e.target.value)} /></Field><div className="flex flex-wrap gap-2"><Button disabled={busy} onClick={() => confirm(status === "REVIEW" ? "Is the money in your account? This marks the order as paid and confirms it." : "Mark the full amount as received? A new order is confirmed too.") && act(() => confirmPayment(id, ref), "Paid and confirmed")}>{status === "REVIEW" ? "Slip is correct: confirm payment" : "Mark as paid"}</Button>{status === "REVIEW" && <ActButton variant="ghost" run={() => rejectSlip(id)} done="The customer can upload a new slip" ask="Reject this slip?">Reject slip</ActButton>}</div></>}
      {canPay && ["PAID", "PARTIALLY_REFUNDED"].includes(status) && (open ? <div className="grid gap-3 border-t pt-3"><p className="text-muted">This records a refund. Send the money yourself through your bank or PayHere.</p><Field label="Amount (Rs.)" hint={`Up to ${money(left)}`}><Input inputMode="numeric" value={amt} onChange={(e) => setAmt(e.target.value.replace(/\D/g, ""))} /></Field><Field label="How it was sent"><Select value={how} onChange={(e) => setHow(e.target.value)}><option>Bank transfer</option><option>PayHere</option><option>Cash</option></Select></Field><Field label="Reference"><Input value={ref} onChange={(e) => setRef(e.target.value)} /></Field><Field label="Reason"><Input value={why} onChange={(e) => setWhy(e.target.value)} /></Field><Button disabled={busy || !amt} onClick={() => act(() => giveRefund(id, Number(amt), how, ref, why), "Refund recorded", () => setOpen(false))}>Record refund</Button></div> : <Button variant="outline" className="justify-self-start" onClick={() => setOpen(true)}>Record a refund</Button>)}
    </div>
  );
}
export function NotePanel({ id, note }: { id: string; note: string }) { const { busy, act } = useAct(); const [n, setN] = useState(note); return <div className="grid gap-3"><Textarea aria-label="Private note" value={n} onChange={(e) => setN(e.target.value)} /><Button size="sm" variant="outline" className="justify-self-start" disabled={busy || n === note} onClick={() => act(() => saveOrderNote(id, n), "Note saved")}>Save note</Button></div>; }
export function ReturnButtons({ id, status }: { id: string; status: string }) {
  const [note, setNote] = useState("");
  if (status === "REQUESTED") return <div className="grid gap-2"><Input aria-label="Note" placeholder="Private note (optional)" className="min-h-9 py-1" value={note} onChange={(e) => setNote(e.target.value)} /><div className="flex gap-2"><ActButton size="sm" run={() => handleReturn(id, "APPROVED", note)} done="Approved">Approve</ActButton><ActButton size="sm" variant="ghost" run={() => handleReturn(id, "REJECTED", note)} done="Not accepted">Don&apos;t accept</ActButton></div></div>;
  if (status === "APPROVED") return <div className="flex flex-wrap gap-2"><ActButton size="sm" run={() => handleReturn(id, "RESTOCK", "")} done="Back in stock">Received, back in stock</ActButton><ActButton size="sm" variant="outline" run={() => handleReturn(id, "WRITE_OFF", "")} done="Received">Received, can&apos;t resell</ActButton></div>;
  return null;
}
export type Sku = { id: string; label: string; price: number; stock: number };
/** Live search-and-add list of sizes, used for staff orders and purchases. Clicking the box lists everything; typing narrows it. */
export function SkuPicker({ skus, onAdd, needStock = false }: { skus: Sku[]; onAdd: (s: Sku) => void; needStock?: boolean }) {
  const [q, setQ] = useState(""), [open, setOpen] = useState(false), [hi, setHi] = useState(0);
  const words = q.toLowerCase().split(" ").filter(Boolean);
  const found = open ? skus.filter((s) => words.every((w) => s.label.toLowerCase().includes(w))).slice(0, 60) : [];
  const ok = (s: Sku) => !needStock || s.stock > 0;
  const add = (s?: Sku) => { if (!s || !ok(s)) return; onAdd(s); setQ(""); setHi(0); };
  return (
    <div className="relative">
      <Input value={q} role="combobox" aria-expanded={open} aria-controls="sku-list" aria-label="Find an item" autoComplete="off" placeholder="Click to see every item, or type a product, colour, size or item code" className="pr-10"
        onChange={(e) => { setQ(e.target.value); setOpen(true); setHi(0); }} onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setHi(Math.min(hi + 1, found.length - 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setHi(Math.max(hi - 1, 0)); }
          else if (e.key === "Enter") { e.preventDefault(); add(found[hi]); }
          else if (e.key === "Escape") setOpen(false);
        }} />
      <ChevronDown aria-hidden className={`pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted transition-transform ${open ? "rotate-180" : ""}`} />
      {open && (
        <ul id="sku-list" role="listbox" className="absolute inset-x-0 top-full z-20 max-h-80 overflow-y-auto border bg-white shadow-lg">
          {found.map((s, i) => (
            <li key={s.id} role="option" aria-selected={i === hi} aria-disabled={!ok(s)}>
              <button type="button" tabIndex={-1} disabled={!ok(s)} onMouseEnter={() => setHi(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => add(s)}
                className={`flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left disabled:cursor-not-allowed disabled:opacity-50 ${i === hi ? "bg-blush" : ""}`}>
                <span>{s.label}</span>
                <span className="flex shrink-0 items-center gap-3 whitespace-nowrap text-[0.95rem]"><span>{money(s.price)}</span><span className={s.stock > 0 ? "text-muted" : "text-danger"}>{s.stock > 0 ? `${s.stock} in stock` : "Sold out"}</span></span>
              </button>
            </li>
          ))}
          {!found.length && <li className="px-3 py-2.5 text-muted">{skus.length ? "Nothing matches." : "There are no items yet."}</li>}
        </ul>
      )}
    </div>
  );
}
export function StaffOrderForm({ skus }: { skus: Sku[] }) {
  const router = useRouter(); const { busy, act } = useAct();
  const [items, setItems] = useState<(Sku & { qty: number })[]>([]);
  const [f, setF] = useState({ name: "", phone: "", email: "", line1: "", city: "", district: "", method: "COD", source: "WHATSAPP", couponCode: "", note: "" });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const inp = (k: keyof typeof f, l: string, p: object = {}) => <Field label={l} error={errs[k]}><Input value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} {...p} /></Field>;
  return (
    <form className="grid gap-5 lg:grid-cols-[1fr_22rem]" onSubmit={(e) => { e.preventDefault(); act(async () => { const r = await createStaffOrder({ ...f, items: items.map((i) => ({ variantId: i.id, qty: i.qty })) } as never); setErrs(r.ok ? {} : r.fields ?? {}); return r; }, "Order created", (r) => router.push(`/admin/orders/${r.id}`)); }}>
      <div className="grid content-start gap-5 border bg-white p-6"><SkuPicker needStock skus={skus} onAdd={(s) => setItems(items.some((i) => i.id === s.id) ? items.map((i) => (i.id === s.id ? { ...i, qty: Math.min(i.stock, i.qty + 1) } : i)) : [...items, { ...s, qty: 1 }])} />
        <ul>{items.map((i) => <li key={i.id} className="flex items-center gap-3 border-b py-2"><span className="flex-1">{i.label}</span><Input aria-label="Quantity" type="number" min={1} max={i.stock} className="w-20" value={i.qty} onChange={(e) => setItems(items.map((x) => (x.id === i.id ? { ...x, qty: Math.max(1, Math.min(i.stock, Number(e.target.value) || 1)) } : x)))} /><span className="w-28 text-right">{money(i.price * i.qty)}</span><button type="button" aria-label="Remove" className="p-2" onClick={() => setItems(items.filter((x) => x.id !== i.id))}><X className="size-4" /></button></li>)}</ul>
        <p className="text-right font-display text-xl">Goods: {money(items.reduce((s, i) => s + i.price * i.qty, 0))}</p><p className="text-right text-muted">Promotions, bundle offers, the coupon and delivery are worked out when you create the order.</p></div>
      <div className="grid content-start gap-4 border bg-white p-6">{inp("name", "Customer name")}{inp("phone", "Mobile number", { type: "tel" })}{inp("email", "Email (optional)", { type: "email" })}{inp("line1", "Address")}{inp("city", "City")}<Field label="District" error={errs.district}><Select value={f.district} onChange={(e) => setF({ ...f, district: e.target.value })}><option value="">Choose…</option>{DISTRICTS.map((d) => <option key={d}>{d}</option>)}</Select></Field><Field label="Came from"><Select value={f.source} onChange={(e) => setF({ ...f, source: e.target.value })}><option value="WHATSAPP">WhatsApp</option><option value="PHONE">Phone</option><option value="FACEBOOK">Facebook</option><option value="INSTAGRAM">Instagram</option><option value="TIKTOK">TikTok</option></Select></Field><Field label="Payment"><Select value={f.method} onChange={(e) => setF({ ...f, method: e.target.value })}><option value="COD">Cash on delivery</option><option value="BANK_TRANSFER">Bank transfer</option></Select></Field>{inp("couponCode", "Coupon (optional)")}{inp("note", "Note (optional)")}<Button type="submit" disabled={busy || !items.length}>Create order</Button></div>
    </form>
  );
}
