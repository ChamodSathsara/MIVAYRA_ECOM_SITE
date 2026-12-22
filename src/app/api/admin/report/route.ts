import { can, currentUser } from "@/server/auth";
import { audit } from "@/server/audit";
import { readRange, report, REPORTS, type ReportKey } from "@/server/reports";
import { toExcel, toPdf } from "@/server/report-files";
export async function GET(req: Request) {
  const q = Object.fromEntries(new URL(req.url).searchParams);
  if (!(q.type in REPORTS)) return new Response("Unknown report", { status: 404 });
  const type = q.type as ReportKey, user = await currentUser();
  if (!can(user, type === "profit" || type === "expenses" ? "finance" : "dashboard")) return new Response("Forbidden", { status: 403 });
  const range = readRange(q), table = await report(type, range), pdf = q.format === "pdf";
  await audit(user, "export", "Reports", null, `${table.title} (${pdf ? "PDF" : "Excel"})`);
  return new Response(new Uint8Array(await (pdf ? toPdf(table) : toExcel(table))), { headers: { "Content-Type": pdf ? "application/pdf" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="mivayra-${type}-${range.from}-to-${range.to}.${pdf ? "pdf" : "xlsx"}"`, "Cache-Control": "private, no-store" } });
}
