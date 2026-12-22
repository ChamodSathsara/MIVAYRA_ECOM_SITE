import { Side, type NavGroup } from "@/components/admin/kit";
import { guard } from "@/components/admin/ui";
import { RESOURCES } from "@/admin/resources";
import { can } from "@/server/auth";
import { db } from "@/server/db";
import type { Permission } from "@/lib/permissions";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await guard();
  const [fresh, slips, returns, reviews] = await Promise.all([db.order.count({ where: { status: "PENDING" } }), db.order.count({ where: { paymentStatus: "REVIEW", status: { not: "CANCELLED" } } }), db.returnRequest.count({ where: { status: "REQUESTED" } }), db.review.count({ where: { status: "PENDING" } })]);
  const r = (key: string): [string, string, Permission] => { const x = RESOURCES.find((y) => y.key === key)!; return [`/admin/r/${key}`, x.label, x.permission]; };
  const map: [string, [string, string, Permission | null, number?][]][] = [
    ["Overview", [["/admin", "Dashboard", null], ["/admin/reports", "Reports", "dashboard"]]],
    ["Sales", [["/admin/orders", "Orders", "orders", fresh], ["/admin/payments", "Payments", "payments", slips], ["/admin/returns", "Returns", "orders", returns], ["/admin/customers", "Customers", "customers"], ["/admin/reviews", "Reviews", "reviews", reviews]]],
    ["Catalogue", [["/admin/products", "Products", "catalog"], r("categories"), r("size-guides"), ["/admin/media", "Media library", "catalog"]]],
    ["Stock", [["/admin/inventory", "Inventory", "inventory"], ["/admin/purchases", "Purchases", "inventory"], r("suppliers"), r("expenses")]],
    ["Marketing", [r("promotions"), r("coupons"), r("bundles"), r("gift-options"), r("gift-questions")]],
    ["Website", [r("home"), r("banners"), r("menus"), r("pages"), r("posts"), r("blog-categories"), r("page-seo"), r("redirects")]],
    ["Settings", [["/admin/settings", "Store settings", "settings"], r("delivery"), ["/admin/wording", "Wording", "settings"], ["/admin/staff", "Staff", "staff"], r("roles"), ["/admin/audit", "Audit log", "staff"]]],
  ];
  const groups: NavGroup[] = map.map(([label, items]) => ({ label, items: items.filter(([, , p]) => !p || can(user, p)).map(([href, l, , count]) => ({ href, label: l, count })) })).filter((g) => g.items.length);
  return <div className="lg:flex"><Side groups={groups} name={user.name} role={user.adminRole?.name ?? "No role"} /><main className="min-w-0 flex-1 p-4 sm:p-8">{children}</main></div>;
}
