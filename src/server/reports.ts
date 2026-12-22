import { db } from "./db";
import { colomboDay, dayEnd, dayStart, formatDate } from "@/lib/utils";

export type Range = { from: string; to: string };
export function readRange(q: Record<string, string | undefined>): Range {
  const ok = (v?: string): v is string => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
  const to = ok(q.to) ? q.to : colomboDay();
  const from = ok(q.from) ? q.from : colomboDay(new Date(dayStart(to).getTime() - 29 * 86_400_000));
  return from <= to ? { from, to } : { from: to, to: from };
}
const span = (r: Range) => ({ gte: dayStart(r.from), lt: dayEnd(r.to) });

/**
 * Sales are orders placed in the range that weren't cancelled. Cost uses the unit cost saved with each
 * order line, so later cost changes don't rewrite past profit. Refunds count on the day they are given.
 */
export async function summary(r: Range) {
  const [orders, refunds, expenses] = await Promise.all([
    db.order.findMany({ where: { createdAt: span(r), status: { not: "CANCELLED" } }, include: { items: true } }),
    db.refund.aggregate({ where: { createdAt: span(r) }, _sum: { amount: true } }),
    db.expense.findMany({ where: { date: span(r) } }),
  ]);
  const days = new Map<string, { sales: number; orders: number }>();
  for (let t = dayStart(r.from).getTime(); t < dayEnd(r.to).getTime(); t += 86_400_000) days.set(colomboDay(new Date(t)), { sales: 0, orders: 0 });
  const products = new Map<string, { name: string; qty: number; sales: number; cost: number }>();
  let sales = 0, delivery = 0, discounts = 0, cost = 0, units = 0, collected = 0;
  for (const o of orders) {
    const d = days.get(colomboDay(o.createdAt));
    if (d) { d.sales += o.total; d.orders++; }
    sales += o.total; delivery += o.deliveryFee; discounts += o.bundleDiscount + o.couponDiscount;
    if (["PAID", "PARTIALLY_REFUNDED", "REFUNDED"].includes(o.paymentStatus)) collected += o.total;
    for (const i of o.items) {
      const qty = i.qty - i.returnedQty;
      cost += i.unitCost * qty;
      if (!i.productId) continue;
      units += qty;
      const p = products.get(i.productId) ?? { name: i.name, qty: 0, sales: 0, cost: 0 };
      p.qty += qty; p.sales += i.unitPrice * qty; p.cost += i.unitCost * qty;
      products.set(i.productId, p);
    }
  }
  const refunded = refunds._sum.amount ?? 0;
  const spent = expenses.reduce((s, e) => s + e.amount, 0);
  const byExpense = [...expenses.reduce((m, e) => m.set(e.category, (m.get(e.category) ?? 0) + e.amount), new Map<string, number>())].sort((a, b) => b[1] - a[1]);
  const gross = sales - refunded - cost;
  return {
    sales, delivery, discounts, refunded, cost, units, collected, gross, expenses: spent, net: gross - spent, orderCount: orders.length, average: orders.length ? Math.round(sales / orders.length) : 0, byExpense,
    days: [...days].map(([day, v]) => ({ day, ...v })), products: [...products.values()].sort((a, b) => b.sales - a.sales),
  };
}

export const REPORTS = { sales: "Sales", products: "Product sales", profit: "Profit", stock: "Stock", expenses: "Expenses", customers: "Customers" } as const;
export type ReportKey = keyof typeof REPORTS;
export type Table = { title: string; subtitle: string; head: string[]; money: number[]; rows: (string | number)[][]; total?: (string | number)[] };

export async function report(key: ReportKey, r: Range): Promise<Table> {
  const subtitle = `${formatDate(dayStart(r.from))} to ${formatDate(dayStart(r.to))}`;
  const title = REPORTS[key];
  if (key === "sales") {
    const rows = await db.order.findMany({ where: { createdAt: span(r) }, orderBy: { createdAt: "asc" } });
    const live = rows.filter((o) => o.status !== "CANCELLED"), sum = (k: "subtotal" | "deliveryFee" | "total" | "refunded") => live.reduce((s, o) => s + o[k], 0);
    return { title, subtitle: `${subtitle}. Cancelled orders are listed but not added up.`, head: ["Order", "Date", "Customer", "District", "Status", "Payment", "Goods", "Discounts", "Delivery", "Total", "Refunded"], money: [6, 7, 8, 9, 10],
      rows: rows.map((o) => [1000 + o.seq, colomboDay(o.createdAt), o.name, o.district, o.status.toLowerCase(), o.paymentStatus.toLowerCase().replace("_", " "), o.subtotal, o.bundleDiscount + o.couponDiscount, o.deliveryFee, o.total, o.refunded]),
      total: ["Total", "", "", "", "", "", sum("subtotal"), live.reduce((s, o) => s + o.bundleDiscount + o.couponDiscount, 0), sum("deliveryFee"), sum("total"), sum("refunded")] };
  }
  if (key === "products") {
    const s = await summary(r);
    return { title, subtitle: `${subtitle}. Before order discounts, without returns.`, head: ["Product", "Sold", "Sales", "Cost", "Margin", "Margin %"], money: [2, 3, 4], rows: s.products.map((p) => [p.name, p.qty, p.sales, p.cost, p.sales - p.cost, p.sales ? Math.round(((p.sales - p.cost) / p.sales) * 100) : 0]), total: ["Total", s.units, s.products.reduce((a, p) => a + p.sales, 0), s.products.reduce((a, p) => a + p.cost, 0), s.products.reduce((a, p) => a + p.sales - p.cost, 0), ""] };
  }
  if (key === "profit") {
    const s = await summary(r);
    return { title, subtitle, head: ["Line", "Amount"], money: [1], rows: [["Sales after discounts, with delivery charges", s.sales], ["Refunds", -s.refunded], ["Cost of goods sold", -s.cost], ["Gross profit", s.gross], ...s.byExpense.map(([c, a]) => [`Expense: ${c}`, -a])], total: ["Net profit", s.net] };
  }
  if (key === "stock") {
    const v = await db.variant.findMany({ include: { product: true }, where: { product: { status: { not: "ARCHIVED" } } }, orderBy: [{ product: { nameEn: "asc" } }, { sortOrder: "asc" }] });
    return { title, subtitle: `As of ${formatDate(new Date(), "en", true)}`, head: ["Code", "Product", "Colour", "Size", "In stock", "Unit cost", "Value at cost", "Alert"], money: [5, 6], rows: v.map((x) => [x.sku, x.product.nameEn, x.colorName, x.size, x.stock, x.product.cost, x.stock * x.product.cost, x.stock === 0 ? "Sold out" : x.stock <= x.lowStockAt ? "Low" : ""]), total: ["Total", "", "", "", v.reduce((s, x) => s + x.stock, 0), "", v.reduce((s, x) => s + x.stock * x.product.cost, 0), ""] };
  }
  if (key === "expenses") {
    const e = await db.expense.findMany({ where: { date: span(r) }, orderBy: { date: "asc" } });
    return { title, subtitle, head: ["Date", "Category", "Note", "Amount"], money: [3], rows: e.map((x) => [colomboDay(x.date), x.category, x.note ?? "", x.amount]), total: ["Total", "", "", e.reduce((s, x) => s + x.amount, 0)] };
  }
  const o = await db.order.findMany({ where: { createdAt: span(r), status: { not: "CANCELLED" } }, select: { phone: true, name: true, district: true, total: true, refunded: true } });
  const m = new Map<string, [string, string, string, number, number]>();
  for (const x of o) { const c = m.get(x.phone) ?? [x.name, x.phone, x.district, 0, 0]; c[3]++; c[4] += x.total - x.refunded; m.set(x.phone, c); }
  return { title, subtitle, head: ["Customer", "Phone", "District", "Orders", "Spent"], money: [4], rows: [...m.values()].sort((a, b) => b[4] - a[4]) };
}
