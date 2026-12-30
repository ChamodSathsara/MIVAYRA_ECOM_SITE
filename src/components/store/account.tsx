"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Check, Field, Input, Select } from "@/components/ui/form";
import { changePassword, deleteAddress, forgotPassword, googleSignIn, login, logout, register, resetPassword, saveAddress, saveProfile, trackOrder, type Fail, type Result } from "@/server/actions/store";
import { useStore } from "./provider";
import { DISTRICTS } from "@/lib/utils";

function useForm() {
  const { t, explain } = useStore();
  const [err, setErr] = useState<Fail | null>(null);
  const [busy, start] = useTransition();
  return {
    busy, er: (k: string) => (err?.fields?.[k] ? t(err.fields[k]) : undefined),
    alert: err && !err.fields ? <p role="alert" className="text-danger">{explain(err)}</p> : null,
    submit: <X,>(fn: (v: Record<string, string>) => Promise<Result<X>>, then: (r: { ok: true } & X) => void) => (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const el = e.currentTarget, v = Object.fromEntries(new FormData(el)) as Record<string, string>;
      start(async () => {
        const r = await fn(v).catch((): Fail => ({ ok: false, error: "error.generic" }));
        if (r.ok) { setErr(null); then(r); } else setErr(r);
      });
    },
  };
}
const safeNext = () => { const n = new URLSearchParams(location.search).get("next"); return n && /^\/(?!\/|\\)/.test(n) ? n : null; };

const GoogleIcon = () => (
  <svg viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z" />
    <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z" />
  </svg>
);

export function LoginForm({ google, error, next, compact }: { google: boolean; error?: string; next?: string; compact?: boolean }) {
  const { t, to, reload } = useStore(); const router = useRouter(); const f = useForm();
  return (
    <div className="grid gap-5">
      <form className="grid gap-5" onSubmit={f.submit((v) => login(v.email, v.password), (r) => { if (r.staff) { location.href = "/admin"; return; } reload(); router.push(next ?? safeNext() ?? to("/account")); router.refresh(); })}>
        <Field label={t("account.email")}><Input name="email" type="email" autoComplete="email" required /></Field>
        <Field label={t("account.password")}><Input name="password" type="password" autoComplete="current-password" required /></Field>
        {f.alert}<Button type="submit" size="lg" disabled={f.busy}>{t("account.login")}</Button>
      </form>
      {google && <Button variant="outline" onClick={() => googleSignIn(next ?? safeNext() ?? to("/account"))}><GoogleIcon />{t("account.google")}</Button>}
      {error && <p role="alert" className="text-danger">{t(error === "AccessDenied" ? "account.googleRefused" : "error.generic")}</p>}
      {compact ? <Link className="link justify-self-start" href={to("/account/forgot")}>{t("account.forgot")}</Link> : <p className="flex flex-wrap justify-between gap-3"><Link className="link" href={to("/account/forgot")}>{t("account.forgot")}</Link><span>{t("account.noAccount")} <Link className="link" href={`${to("/account/register")}${safeNext() ? `?next=${encodeURIComponent(safeNext()!)}` : ""}`}>{t("account.register")}</Link></span></p>}
    </div>
  );
}
export function RegisterForm() {
  const { t, to, reload } = useStore(); const router = useRouter(); const f = useForm();
  return (
    <form className="grid gap-5" onSubmit={f.submit((v) => register(v as never), () => { reload(); router.push(safeNext() ?? to("/account")); router.refresh(); })}>
      <Field label={t("checkout.name")} error={f.er("name")}><Input name="name" autoComplete="name" /></Field>
      <Field label={t("account.email")} error={f.er("email")}><Input name="email" type="email" autoComplete="email" /></Field>
      <Field label={t("checkout.phone")} error={f.er("phone")}><Input name="phone" type="tel" autoComplete="tel-national" /></Field>
      <Field label={t("account.password")} hint={t("account.passwordHint")} error={f.er("password")}><Input name="password" type="password" autoComplete="new-password" /></Field>
      {f.alert}<Button type="submit" size="lg" disabled={f.busy}>{t("account.register")}</Button>
      <p>{t("account.haveAccount")} <Link className="link" href={to("/account/login")}>{t("account.login")}</Link></p>
    </form>
  );
}
export function ForgotForm() {
  const { t, locale } = useStore(); const f = useForm(); const [sent, setSent] = useState(false);
  if (sent) return <p role="status" className="bg-blush p-5">{t("account.linkSent")}</p>;
  return <form className="grid gap-5" onSubmit={f.submit((v) => forgotPassword(v.email, locale), () => setSent(true))}><p className="text-muted">{t("account.forgotText")}</p><Field label={t("account.email")}><Input name="email" type="email" required /></Field>{f.alert}<Button type="submit" disabled={f.busy}>{t("account.sendLink")}</Button></form>;
}
export function ResetForm({ token }: { token: string }) {
  const { t, to } = useStore(); const f = useForm(); const router = useRouter();
  return <form className="grid gap-5" onSubmit={f.submit((v) => resetPassword(token, v.password), () => { toast.success(t("account.resetDone")); router.push(to("/account/login")); })}><Field label={t("account.newPassword")} hint={t("account.passwordHint")}><Input name="password" type="password" autoComplete="new-password" required /></Field>{f.alert}<Button type="submit" disabled={f.busy}>{t("account.reset")}</Button></form>;
}
export function LogoutButton() {
  const { t, to } = useStore();
  return <Button variant="outline" size="sm" onClick={async () => { await logout(); location.href = to("/"); }}>{t("account.logout")}</Button>;
}
export function ProfileForms({ name, phone, hasPassword }: { name: string; phone: string; hasPassword: boolean }) {
  const { t } = useStore(); const a = useForm(), b = useForm(); const [k, setK] = useState(0);
  const ok = () => toast.success(t("account.saved"));
  return (
    <div className="grid gap-12 md:grid-cols-2">
      <form className="grid content-start gap-5" onSubmit={a.submit((v) => saveProfile(v as never), ok)}><Field label={t("checkout.name")} error={a.er("name")}><Input name="name" defaultValue={name} autoComplete="name" /></Field><Field label={t("checkout.phone")} error={a.er("phone")}><Input name="phone" type="tel" defaultValue={phone.replace(/^94/, "0")} /></Field>{a.alert}<Button type="submit" disabled={a.busy}>{t("account.saveChanges")}</Button></form>
      <form key={k} className="grid content-start gap-5" onSubmit={b.submit((v) => changePassword(v.current ?? "", v.next), () => { ok(); setK(k + 1); })}>{hasPassword && <Field label={t("account.currentPassword")} error={b.er("current")}><Input name="current" type="password" autoComplete="current-password" required /></Field>}<Field label={t("account.newPassword")} hint={t("account.passwordHint")} error={b.er("next")}><Input name="next" type="password" autoComplete="new-password" required /></Field>{b.alert}<Button type="submit" disabled={b.busy}>{t("account.changePassword")}</Button></form>
    </div>
  );
}
export function Addresses({ list }: { list: { id: string; label: string; name: string; phone: string; line1: string; line2: string | null; city: string; district: string; isDefault: boolean }[] }) {
  const { t } = useStore(); const f = useForm(); const router = useRouter(); const [k, setK] = useState(0);
  return (
    <>
      <ul className="grid gap-4 sm:grid-cols-2">{list.map((a) => <li key={a.id} className="bg-white p-5"><p className="font-medium">{a.label}</p><p className="text-muted">{a.name}<br />{a.line1}{a.line2 && `, ${a.line2}`}<br />{a.city}, {a.district}<br />{a.phone.replace(/^94/, "0")}</p><button className="link mt-2 min-h-11 text-danger" onClick={async () => { await deleteAddress(a.id); router.refresh(); }}>{t("account.delete")}</button></li>)}</ul>
      <details className="mt-6" key={k}><summary className="link inline-block text-burgundy">{t("account.addAddress")}</summary>
        <form className="mt-5 grid gap-5 sm:grid-cols-2" onSubmit={f.submit((v) => saveAddress({ ...v, isDefault: v.isDefault === "on" }), () => { setK(k + 1); router.refresh(); })}>
          {([["label", t("account.addressLabel")], ["name", t("checkout.name")], ["phone", t("checkout.phone")], ["line1", t("checkout.line1")], ["line2", t("checkout.line2")], ["city", t("checkout.city")]] as const).map(([n, l]) => <Field key={n} label={l} error={f.er(n)}><Input name={n} /></Field>)}
          <Field label={t("checkout.district")} error={f.er("district")}><Select name="district" defaultValue=""><option value="">{t("checkout.chooseDistrict")}</option>{DISTRICTS.map((d) => <option key={d}>{d}</option>)}</Select></Field>
          <Check name="isDefault" label={t("account.default")} className="self-end" />
          {f.alert}<Button type="submit" className="sm:col-span-2" disabled={f.busy}>{t("account.addAddress")}</Button>
        </form></details>
    </>
  );
}
export function TrackForm() {
  const { t, to } = useStore(); const f = useForm(); const router = useRouter();
  return <form className="grid gap-5" onSubmit={f.submit((v) => trackOrder(v.number, v.phone), (r) => router.push(to(`/order/${r.token}`)))}><Field label={t("order.number")}><Input name="number" placeholder="MV-1001" required /></Field><Field label={t("checkout.phone")}><Input name="phone" type="tel" autoComplete="tel-national" required /></Field>{f.alert}<Button type="submit" size="lg" disabled={f.busy}>{t("track.button")}</Button></form>;
}
