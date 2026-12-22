import { StaffDialog } from "@/components/admin/misc";
import { DataTable, guard, Head } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { db } from "@/server/db";
export const metadata = { title: "Staff" };
export default async function Staff() {
  await guard("staff");
  const [rows, roles] = await Promise.all([db.user.findMany({ where: { role: "STAFF" }, orderBy: { createdAt: "asc" }, include: { adminRole: true } }), db.adminRole.findMany({ orderBy: { createdAt: "asc" }, select: { id: true, name: true } })]);
  return <><Head title="Staff" intro="Each person signs in with their own account, so the audit log shows who did what." action={<StaffDialog roles={roles} />} /><DataTable head={["Name", "Email", "Role", ""]} empty="No staff yet.">{rows.map((u) => <tr key={u.id}><td>{u.name} {u.disabled && <Badge tone="bad">Off</Badge>}</td><td>{u.email}</td><td>{u.adminRole?.name}</td><td className="text-right"><StaffDialog roles={roles} person={{ id: u.id, name: u.name, email: u.email, adminRoleId: u.adminRoleId, disabled: u.disabled }} /></td></tr>)}</DataTable></>;
}
