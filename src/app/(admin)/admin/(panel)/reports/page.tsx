import { buttonVariants } from "@/components/ui/button";
import { RangePicker, Tabs } from "@/components/admin/kit";
import { DataTable, guard, Head } from "@/components/admin/ui";
import { can } from "@/server/auth";
import { flat, type Search } from "@/server/page-utils";
import { readRange, report, REPORTS, type ReportKey } from "@/server/reports";
import { cn, money } from "@/lib/utils";
export const metadata = { title: "Reports" };
export default async function Reports({ searchParams }: { searchParams: Search }) {
  const user = await guard("dashboard");
  const q = flat(await searchParams), r = readRange(q), fin = can(user, "finance");
  const keys = (Object.keys(REPORTS) as ReportKey[]).filter((k) => fin || !["profit", "expenses"].includes(k));
  const key = keys.includes(q.type as ReportKey) ? (q.type as ReportKey) : "sales";
  const t = await report(key, r);
  const link = (f: string) => `/api/admin/report?type=${key}&from=${r.from}&to=${r.to}&format=${f}`;
  const cell = (v: string | number, i: number) => (typeof v === "number" && t.money.includes(i) ? money(v) : v);
  const right = t.head.map((_, i) => i).filter((i) => t.money.includes(i) || typeof t.rows[0]?.[i] === "number");
  return (
    <>
      <Head title="Reports" action={<><a className={buttonVariants({ size: "sm" })} href={link("xlsx")} download>Download Excel</a><a className={buttonVariants({ size: "sm", variant: "outline" })} href={link("pdf")} download>Download PDF</a></>} />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><Tabs name="type" options={keys.map((k) => ({ value: k === "sales" ? "" : k, label: REPORTS[k] }))} />{key !== "stock" && <RangePicker {...r} />}</div>
      <p className="mb-3 text-muted">{t.subtitle}</p>
      <DataTable head={t.head} right={right} empty="Nothing to show for these dates.">{[...t.rows.slice(0, 300).map((row, n) => <tr key={n}>{row.map((v, i) => <td key={i} className={cn(right.includes(i) && "text-right")}>{cell(v, i)}</td>)}</tr>), ...(t.total && t.rows.length ? [<tr key="total" className="bg-blush/50 font-medium">{t.total.map((v, i) => <td key={i} className={cn(right.includes(i) && "text-right")}>{cell(v, i)}</td>)}</tr>] : [])]}</DataTable>
      {t.rows.length > 300 && <p className="mt-3 text-muted">Showing the first 300 of {t.rows.length} rows. The downloads have all of them.</p>}
    </>
  );
}
