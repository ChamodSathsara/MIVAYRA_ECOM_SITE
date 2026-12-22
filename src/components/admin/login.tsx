"use client";
import { useState, useTransition } from "react";
import { Emblem } from "@/components/store/emblem";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { login, logout } from "@/server/actions/store";
import en from "@/i18n/en";
import { LoginBox } from "./kit";
export function AdminLogin() {
  const [err, setErr] = useState(""), [busy, start] = useTransition();
  return <LoginBox><form className="w-full max-w-sm bg-ivory p-8 text-charcoal" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); start(async () => { const r = await login(String(f.get("email")), String(f.get("password"))).catch(() => null); if (r?.ok && r.staff) { location.href = "/admin"; return; } if (r?.ok) await logout(); setErr(r ? (r.ok ? "This account can't use the admin." : en[r.error]) : "The connection dropped. Please try again."); }); }}>
    <Emblem className="h-10 w-auto text-burgundy" /><h1 className="mt-5 font-display text-2xl">Store admin</h1>
    <div className="mt-6 grid gap-4"><Field label="Email"><Input name="email" type="email" autoComplete="username" required /></Field><Field label="Password"><Input name="password" type="password" autoComplete="current-password" required /></Field>{err && <p role="alert" className="text-danger">{err}</p>}<Button type="submit" disabled={busy}>Sign in</Button></div></form></LoginBox>;
}
