import { redirect } from "next/navigation";
import { AdminLogin } from "@/components/admin/login";
import { currentUser } from "@/server/auth";
export const metadata = { title: "Sign in" };
export default async function Page() { if ((await currentUser())?.role === "STAFF") redirect("/admin"); return <AdminLogin />; }
