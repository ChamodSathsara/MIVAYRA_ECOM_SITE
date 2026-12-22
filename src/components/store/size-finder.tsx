"use client";
import { useState } from "react";
import { useStore } from "./provider";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { recommendSize, type SizeResult, type SizeRow } from "@/lib/sizing";

export function SizeChart({ rows, note }: { rows: SizeRow[]; note?: string }) {
  const { t } = useStore();
  const r = (a: number, b: number) => (a === b ? a : `${a}–${b}`);
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-80 text-left"><caption className="mb-2 text-left text-muted">{t("size.chart")}</caption>
        <thead><tr className="border-b border-burgundy">{[t("product.size"), t("size.bust"), t("size.waist"), t("size.hip")].map((h) => <th key={h} scope="col" className="py-2 pr-4 font-medium">{h}</th>)}</tr></thead>
        <tbody>{rows.map((x) => <tr key={x.size} className="border-b"><th scope="row" className="py-2 pr-4 font-medium">{x.size}</th><td className="pr-4">{r(x.bustMin, x.bustMax)}</td><td className="pr-4">{r(x.waistMin, x.waistMax)}</td><td>{r(x.hipMin, x.hipMax)}</td></tr>)}</tbody>
      </table>
      {note && <p className="mt-3 text-muted">{note}</p>}
    </div>
  );
}
export function SizeFinder({ rows, onUse }: { rows: SizeRow[]; onUse?: (size: string) => void }) {
  const { t } = useStore();
  const [unit, setUnit] = useState<"cm" | "in">("cm");
  const [m, setM] = useState({ bust: "", waist: "", hip: "" });
  const [res, setRes] = useState<SizeResult | "empty" | undefined>();
  const run = () => {
    const n = (v: string) => { const x = parseFloat(v); return x > 0 ? x * (unit === "in" ? 2.54 : 1) : undefined; };
    const v = { bust: n(m.bust), waist: n(m.waist), hip: n(m.hip) };
    setRes(v.bust || v.waist || v.hip ? recommendSize(rows, v) : "empty");
  };
  return (
    <form onSubmit={(e) => { e.preventDefault(); run(); }}>
      <p className="text-muted">{t("size.intro")}</p>
      <div role="group" aria-label={t("size.unit")} className="mt-4 inline-flex border border-burgundy">
        {(["cm", "in"] as const).map((u) => <button type="button" key={u} aria-pressed={unit === u} onClick={() => { setUnit(u); setRes(undefined); }} className="min-h-10 px-5 aria-pressed:bg-burgundy aria-pressed:text-gold">{t(`size.${u}`)}</button>)}
      </div>
      <div className="mt-4 grid grid-cols-3 gap-3">{(["bust", "waist", "hip"] as const).map((k) => <Field key={k} label={t(`size.${k}`)}><Input inputMode="decimal" name={k} value={m[k]} onChange={(e) => { setM({ ...m, [k]: e.target.value.replace(/[^\d.]/g, "") }); setRes(undefined); }} /></Field>)}</div>
      <Button type="submit" className="mt-4">{t("size.button")}</Button>
      <div aria-live="polite">
        {res === "empty" && <p className="mt-4 text-danger">{t("size.enter")}</p>}
        {res === null && <p className="mt-4">{t("size.none")}</p>}
        {res && res !== "empty" && (
          <div className="mt-5 bg-blush p-5"><p className="display text-3xl text-burgundy">{t("size.result", { size: res.size })}</p>
            {res.alternative && <p className="mt-2">{t("size.between", { alt: res.alternative })}</p>}
            {onUse && <Button className="mt-4" size="sm" onClick={() => onUse(res.size)}>{t("size.use", { size: res.size })}</Button>}
          </div>
        )}
      </div>
    </form>
  );
}
export function SizeGuidePage({ guides }: { guides: { id: string; name: string; note: string; rows: SizeRow[] }[] }) {
  const { t } = useStore();
  const [i, setI] = useState(0);
  const g = guides[i];
  if (!g) return null;
  return (
    <div className="mt-8">
      {guides.length > 1 && <div role="group" aria-label={t("size.guide")} className="mb-8 flex flex-wrap gap-2">{guides.map((x, n) => <button key={x.id} aria-pressed={n === i} onClick={() => setI(n)} className="min-h-11 border border-burgundy px-4 text-burgundy aria-pressed:bg-burgundy aria-pressed:text-gold">{x.name}</button>)}</div>}
      <div className="grid gap-12 lg:grid-cols-2"><SizeFinder key={g.id} rows={g.rows} /><SizeChart rows={g.rows} note={g.note} /></div>
    </div>
  );
}
