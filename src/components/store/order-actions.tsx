"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { buttonVariants } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/form";
import { cancelMyOrder, requestReturn, uploadSlip } from "@/server/actions/store";
import { shrink } from "./reviews";
import { useStore } from "./provider";

export function SlipForm({ token }: { token: string }) {
  const { t, explain } = useStore();
  const router = useRouter();
  const [busy, start] = useTransition();
  return (
    <form className="mt-5 grid max-w-md gap-3" onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); start(async () => {
      const file = fd.get("file") as File;
      if (!file?.size) { toast.error(t("error.file")); return; }
      fd.set("file", await shrink(file, 2200)); fd.set("token", token);
      const r = await uploadSlip(fd).catch(() => null);
      if (r?.ok) router.refresh(); else toast.error(r ? explain(r) : t("error.file"));
    }); }}><Field label={t("order.uploadSlip")}><Input type="file" name="file" accept="image/jpeg,image/png,image/webp,application/pdf" /></Field><Button type="submit" disabled={busy}>{t("order.uploadSlip")}</Button></form>
  );
}
export function CancelButton({ token }: { token: string }) {
  const { t, explain } = useStore();
  const router = useRouter();
  const [busy, start] = useTransition();
  return <Button variant="ghost" disabled={busy} onClick={() => confirm(t("order.cancelConfirm")) && start(async () => { const r = await cancelMyOrder(token).catch(() => null); if (r?.ok) toast(t("order.cancelled")); else toast.error(r ? explain(r) : t("error.generic")); router.refresh(); })}>{t("order.cancel")}</Button>;
}
export function ReturnForm({ token, items }: { token: string; items: { id: string; name: string; label: string | null; max: number }[] }) {
  const { t, explain } = useStore();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<Record<string, number>>({});
  const [reason, setReason] = useState("");
  const [busy, start] = useTransition();
  return (
    <Dialog open={open} onOpenChange={setOpen}><DialogTrigger className={buttonVariants({ variant: "outline" })}>{t("order.return")}</DialogTrigger>
      <DialogContent title={t("order.return")} closeLabel={t("nav.close")}>
        <form className="grid gap-5" onSubmit={(e) => { e.preventDefault(); start(async () => {
          const r = await requestReturn(token, Object.entries(picked).filter(([, q]) => q > 0).map(([orderItemId, qty]) => ({ orderItemId, qty })), reason).catch(() => null);
          if (r?.ok) { setOpen(false); toast.success(t("order.returnSent")); router.refresh(); } else toast.error(r ? explain(r) : t("error.generic"));
        }); }}>
          <fieldset><legend className="mb-2 font-medium">{t("order.returnPick")}</legend>{items.map((i) => <label key={i.id} className="flex items-center justify-between gap-4 border-b py-2"><span>{i.name} <span className="text-muted">{i.label}</span></span><select className="field w-20" value={picked[i.id] ?? 0} onChange={(e) => setPicked({ ...picked, [i.id]: Number(e.target.value) })}>{Array.from({ length: i.max + 1 }, (_, n) => <option key={n}>{n}</option>)}</select></label>)}</fieldset>
          <Field label={t("order.returnReason")}><Textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={1000} required minLength={3} /></Field>
          <Button type="submit" disabled={busy || !Object.values(picked).some(Boolean)}>{t("order.returnSend")}</Button>
        </form>
      </DialogContent></Dialog>
  );
}
