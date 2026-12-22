import { StaffOrderForm } from "@/components/admin/order-panels";
import { guard, Head } from "@/components/admin/ui";
import { loadSkus } from "@/server/skus";
export const metadata = { title: "New order" };
export default async function NewOrder() { await guard("orders"); return <><Head title="New order" back={{ href: "/admin/orders", label: "Orders" }} intro="For orders that come in over WhatsApp, phone or social media. Stock is taken straight away." /><StaffOrderForm skus={(await loadSkus()).map(({ cost: _c, ...s }) => s)} /></>; }
