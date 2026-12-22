import "server-only";
import ExcelJS from "exceljs";
import { PDFDocument, rgb, StandardFonts, type PDFFont } from "pdf-lib";
import type { Table } from "./reports";
import { formatDate } from "@/lib/utils";

export async function toExcel(t: Table) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(t.title, { views: [{ state: "frozen", ySplit: 4 }] });
  ws.addRow([`MIVAYRA: ${t.title}`]).font = { bold: true, size: 14, color: { argb: "FF520E27" } };
  ws.addRow([t.subtitle]);
  ws.addRow([]);
  const head = ws.addRow(t.head);
  head.eachCell((c) => { c.font = { bold: true, color: { argb: "FFE9CF96" } }; c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF520E27" } }; });
  // Text that starts with = + - or @ could run as a formula when opened; ExcelJS stores strings as text, so it can't.
  t.rows.forEach((r) => ws.addRow(r));
  if (t.total) ws.addRow(t.total).font = { bold: true };
  t.head.forEach((h, i) => {
    const col = ws.getColumn(i + 1);
    col.width = Math.min(44, Math.max(h.length, ...t.rows.slice(0, 400).map((r) => String(r[i]).length)) + 3);
    if (t.money.includes(i)) col.numFmt = "#,##0;[Red]-#,##0";
  });
  if (t.rows.length) ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4 + t.rows.length, column: t.head.length } };
  return Buffer.from(await wb.xlsx.writeBuffer());
}

/** The built-in PDF fonts only cover Latin letters, so anything else (such as a name typed in Sinhala) is replaced. */
const safe = (font: PDFFont, s: string) => { const set = new Set(font.getCharacterSet()); return [...s.replace(/−/g, "-")].map((c) => (set.has(c.codePointAt(0)!) ? c : "?")).join(""); };
export async function toPdf(t: Table) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`MIVAYRA ${t.title}`);
  const [reg, bold] = [await pdf.embedFont(StandardFonts.Helvetica), await pdf.embedFont(StandardFonts.HelveticaBold)];
  const wide = t.head.length > 6;
  const [W, H] = wide ? [842, 595] : [595, 842], M = 36, size = wide ? 7.5 : 9, lh = size + 7;
  const wine = rgb(0.322, 0.055, 0.153), gold = rgb(0.914, 0.812, 0.588), ink = rgb(0.13, 0.106, 0.114);
  const show = (v: string | number, i: number) => (typeof v === "number" && t.money.includes(i) ? v.toLocaleString("en-LK") : String(v));
  const need = t.head.map((h, i) => Math.min(190, Math.max(bold.widthOfTextAtSize(h, size), ...[...t.rows, ...(t.total ? [t.total] : [])].map((r) => bold.widthOfTextAtSize(safe(bold, show(r[i], i)), size))) + 10));
  const k = (W - 2 * M) / need.reduce((a, b) => a + b, 0), widths = need.map((n) => n * k);
  const fit = (f: PDFFont, s: string, w: number) => { let x = safe(f, s); if (f.widthOfTextAtSize(x, size) <= w) return x; while (x && f.widthOfTextAtSize(x + "...", size) > w) x = x.slice(0, -1); return x + "..."; };
  let page = pdf.addPage([W, H]), y = H - M;
  const line = (r: (string | number)[], f: PDFFont, color = ink) => { let x = M; r.forEach((v, i) => { const s = fit(f, show(v, i), widths[i] - 8), right = typeof v === "number" || (t.money.includes(i)); page.drawText(s, { x: right ? x + widths[i] - 4 - f.widthOfTextAtSize(s, size) : x + 4, y: y + 5, size, font: f, color }); x += widths[i]; }); };
  const header = () => { page.drawRectangle({ x: M, y, width: W - 2 * M, height: lh, color: wine }); line(t.head, bold, gold); y -= lh; };
  page.drawText(`MIVAYRA  ${t.title}`, { x: M, y: y - 16, size: 18, font: bold, color: wine });
  page.drawText(safe(reg, t.subtitle), { x: M, y: y - 32, size: 9, font: reg, color: ink });
  y -= 60; header();
  for (const r of t.rows) { if (y < M + lh) { page = pdf.addPage([W, H]); y = H - M - lh; header(); } line(r, reg); page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.4, color: rgb(0.88, 0.82, 0.78) }); y -= lh; }
  if (!t.rows.length) { page.drawText("Nothing to show for these dates.", { x: M + 4, y: y + 5, size, font: reg }); y -= lh; }
  if (t.total) { if (y < M + lh) { page = pdf.addPage([W, H]); y = H - M - lh; } line(t.total, bold); }
  pdf.getPages().forEach((p, i, all) => p.drawText(`Made ${formatDate(new Date(), "en", true)}. Page ${i + 1} of ${all.length}`, { x: M, y: 18, size: 7.5, font: reg, color: ink }));
  return Buffer.from(await pdf.save());
}
