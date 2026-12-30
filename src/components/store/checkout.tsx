"use client";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { Banknote, CreditCard, Landmark, Gift } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Check, Field, Input, Select, Textarea } from "@/components/ui/form";
import { toast } from "sonner";
import { checkout, getCart, uploadSlip, type Fail } from "@/server/actions/store";
import { shrink } from "./reviews";
import { Totals } from "./cart";
import { useStore } from "./provider";
import { cn, DISTRICTS, money } from "@/lib/utils";
import type { PublicCart } from "@/server/cart";

export type SavedAddress = { id: string; label: string; name: string; phone: string; line1: string; line2: string | null; city: string; district: string; isDefault: boolean };
export type ZoneView = { districts: string[]; eta: string; cod: boolean };
type Method = "COD" | "BANK_TRANSFER" | "PAYHERE";

export function CheckoutForm({ initial, saved, me, zones, methods, codMax, packaging, bankDetails }: { initial: PublicCart; saved: SavedAddress[]; me: { name: string; email: string; phone: string } | null; zones: ZoneView[]; methods: Method[]; codMax: number; packaging: string; bankDetails: string }) {
  const { t, tx, to, locale, explain, setCart: setCount } = useStore();
  const router = useRouter();
  const def = saved.find((a) => a.isDefault) ?? saved[0];
  const local = (p?: string | null) => (p ? p.replace(/^94/, "0") : "");
  const [f, setF] = useState({ name: def?.name ?? me?.name ?? "", phone: local(def?.phone ?? me?.phone), email: me?.email ?? "", line1: def?.line1 ?? "", line2: def?.line2 ?? "", city: def?.city ?? "", district: def?.district ?? "", surprise: false, recipientName: "", recipientPhone: "", deliveryDate: "", note: "" });
  const [cart, setCart] = useState(initial);
  const [method, setMethod] = useState<Method | "">("");
  const [slip, setSlip] = useState<File | null>(null);
  const [err, setErr] = useState<Fail | null>(null);
  const [busy, start] = useTransition();
  const form = useRef<HTMLFormElement>(null);
  const zone = zones.find((z) => z.districts.includes(f.district));
  const codOk = (!zone || zone.cod) && (!codMax || cart.totals.total <= codMax);
  const usable = methods.filter((m) => m !== "COD" || codOk);
  const free = cart.lines.length > 0 && cart.totals.total === 0;
  const chosen = free ? "COD" : usable.includes(method as Method) ? method : usable[0];
  const quote = (district: string) => start(async () => setCart(await getCart(district)));
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => { setF((x) => ({ ...x, [k]: e.target.value })); setErr((x) => (x?.fields?.[k] ? (({ [k]: _gone, ...fields }) => (Object.keys(fields).length ? { ...x, fields } : null))(x.fields) : x)); if (k === "district") quote(e.target.value); };
  const er = (k: string) => (err?.fields?.[k] ? t(err.fields[k]) : undefined);
  const info = { COD: [t("checkout.cod"), t("checkout.codHint"), Banknote], BANK_TRANSFER: [t("checkout.bank"), t("checkout.bankHint"), Landmark], PAYHERE: [t("checkout.payhere"), t("checkout.payhereHint"), CreditCard] } as const;
  const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);

  const submit = () => start(async () => {
    setErr(null);
    // The first quote for a saved address may not have been fetched yet.
    const bank = chosen === "BANK_TRANSFER";
    if (bank && !slip) { setErr({ ok: false, error: "checkout.slipNeeded" }); return; }
    const latest = await getCart(f.district);
    if (f.district && latest.totals.total !== cart.totals.total) { setCart(latest); setErr({ ok: false, error: "error.changed" }); return; }
    const r = await checkout({ ...f, district: f.district as (typeof DISTRICTS)[number], method: chosen as Method, locale, expectedTotal: latest.totals.total }).catch((): Fail => ({ ok: false, error: "error.generic" }));
    if (r.ok) {
      setCount(0);
      if (bank && slip) {
        // The order exists now; attach the slip so it waits for our check. If this fails, the order page lets them try again.
        const fd = new FormData(); fd.set("token", r.token); fd.set("file", await shrink(slip, 2200));
        const up = await uploadSlip(fd).catch(() => null);
        if (!up?.ok) toast.error(t("checkout.slipLater"));
      }
      router.push(to(`/order/${r.token}?new=1`)); return;
    }
    setErr(r);
    if (r.error === "error.changed" || r.error === "error.stock") setCart(await getCart(f.district));
    setTimeout(() => form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), 30);
  });

  const h = "display mb-5 text-2xl sm:text-3xl";
  return (
    <form ref={form} noValidate onSubmit={(e) => { e.preventDefault(); if (!busy) submit(); }} className="mt-8 grid gap-12 lg:grid-cols-[1fr_24rem]">
      <div className="grid gap-12">
        <section><h2 className={h}>{t("checkout.contact")}</h2>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label={t("checkout.name")} error={er("name")} className="sm:col-span-2"><Input name="name" autoComplete="name" value={f.name} onChange={set("name")} /></Field>
            <Field label={t("checkout.phone")} hint={t("checkout.phoneHint")} error={er("phone")}><Input name="phone" type="tel" autoComplete="tel-national" value={f.phone} onChange={set("phone")} /></Field>
            <Field label={t("checkout.email")} error={er("email")}><Input name="email" type="email" autoComplete="email" value={f.email} onChange={set("email")} /></Field>
          </div>
        </section>
        <section><h2 className={h}>{t("checkout.address")}</h2>
          {saved.length > 1 && <Field label={t("checkout.saved")} className="mb-5"><Select defaultValue={def?.id} onChange={(e) => { const a = saved.find((x) => x.id === e.target.value); if (a) { setF((x) => ({ ...x, line1: a.line1, line2: a.line2 ?? "", city: a.city, district: a.district, name: a.name, phone: local(a.phone) })); quote(a.district); } }}>{saved.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}</Select></Field>}
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label={t("checkout.line1")} error={er("line1")} className="sm:col-span-2"><Input name="line1" autoComplete="address-line1" value={f.line1} onChange={set("line1")} /></Field>
            <Field label={t("checkout.line2")} className="sm:col-span-2"><Input name="line2" autoComplete="address-line2" value={f.line2} onChange={set("line2")} /></Field>
            <Field label={t("checkout.city")} error={er("city")}><Input name="city" autoComplete="address-level2" value={f.city} onChange={set("city")} /></Field>
            <Field label={t("checkout.district")} error={er("district")} hint={zone ? t("checkout.arrives", { eta: zone.eta }) : undefined}><Select name="district" value={f.district} onChange={set("district")}><option value="">{t("checkout.chooseDistrict")}</option>{DISTRICTS.filter((d) => zones.some((z) => z.districts.includes(d))).map((d) => <option key={d}>{d}</option>)}</Select></Field>
          </div>
          <Check className="mt-5" name="surprise" checked={f.surprise} onChange={(e) => setF({ ...f, surprise: e.target.checked })} label={t("checkout.surprise")} hint={t("checkout.surpriseHint")} />
          {f.surprise && <div className="mt-3 grid gap-5 bg-blush p-5 sm:grid-cols-2"><Field label={t("checkout.recipient")} error={er("recipientName")}><Input name="recipientName" value={f.recipientName} onChange={set("recipientName")} /></Field><Field label={t("checkout.recipientPhone")} error={er("recipientPhone")}><Input name="recipientPhone" type="tel" value={f.recipientPhone} onChange={set("recipientPhone")} /></Field></div>}
          <div className="mt-5 grid gap-5 sm:grid-cols-2"><Field label={t("checkout.date")}><Input type="date" min={tomorrow} value={f.deliveryDate} onChange={set("deliveryDate")} /></Field><Field label={t("checkout.note")} className="sm:col-span-2"><Textarea value={f.note} maxLength={500} onChange={set("note")} /></Field></div>
        </section>
        <section><h2 className={h}>{t("checkout.payment")}</h2>
          {free ? <p className="flex items-start gap-3 border border-gold bg-white p-4"><Gift className="mt-0.5 size-5 shrink-0 text-gold-deep" aria-hidden /><span><span className="font-medium">{t("checkout.freeOrder")}</span><span className="block text-muted">{t("checkout.freeOrderHint")}</span></span></p> : <>
          {!usable.length && <p role="alert" className="text-danger">{t("checkout.noPayment")}</p>}
          <div className="grid gap-3">{methods.map((m) => { const [name, hint, Icon] = info[m]; const off = m === "COD" && !codOk; return (
            <label key={m} className={cn("relative flex items-start gap-4 border bg-white p-4", chosen === m ? "border-burgundy outline-1 outline-burgundy" : "border-[#cdb9af]", off && "opacity-60")}>
              <input type="radio" name="method" value={m} checked={chosen === m} disabled={off} onChange={() => setMethod(m)} className="mt-1 size-5 accent-burgundy" /><span className="flex-1"><span className="font-medium">{name}</span><span className="block text-muted">{off ? t("checkout.codOff") : hint}</span></span><Icon className="size-6 text-gold-deep" aria-hidden />
            </label>); })}</div>
          {chosen === "BANK_TRANSFER" && (
            <div className="mt-4 grid gap-3 border border-gold bg-white p-4">
              <p className="font-medium">{t("checkout.bankDetailsTitle")}</p>
              <p className="text-muted">{t("checkout.bankPay", { amount: money(cart.totals.total) })}</p>
              <p className="whitespace-pre-line bg-ivory p-4">{bankDetails}</p>
              <Field label={t("checkout.slip")} hint={t("checkout.slipHint")}><Input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => { setSlip(e.target.files?.[0] ?? null); setErr(null); }} /></Field>
            </div>
          )}</>}
        </section>
      </div>
      <aside className="self-start bg-white p-6 lg:sticky lg:top-24">
        <ul className="mb-4 max-h-72 overflow-y-auto border-b pb-3">{cart.lines.map((l) => <li key={l.id} className="flex justify-between gap-3 py-1.5"><span>{tx(l.nameEn, l.nameSi)} <span className="text-muted">{l.size !== "One size" && l.size} ×{l.qty}</span></span><span className="whitespace-nowrap">{l.unit === 0 ? t("product.free") : money(l.unit * l.qty)}</span></li>)}{cart.gifts.map((g) => <li key={g.id} className="flex justify-between gap-3 py-1.5"><span>{t("cart.giftBox")}</span><span>{money(g.fee)}</span></li>)}</ul>
        <Totals cart={cart} district />
        {packaging && <p className="mt-4 bg-blush p-4 text-[0.98rem]"><strong className="font-medium">{t("checkout.discreet")}.</strong> {packaging}</p>}
        {err && <p role="alert" className="mt-4 text-danger">{explain(err)}</p>}
        <Button type="submit" size="lg" className="mt-5 w-full" disabled={busy || (!free && !usable.length)}>{t(busy ? "checkout.placing" : "checkout.place")}</Button>
        <p className="mt-3 text-sm text-muted">{t("checkout.terms")}</p>
      </aside>
    </form>
  );
}
