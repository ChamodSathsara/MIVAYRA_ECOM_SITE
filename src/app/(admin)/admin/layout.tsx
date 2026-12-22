import "../../globals.css";
import type { Metadata } from "next";
import { Toaster } from "sonner";
import { fontVars } from "@/app/fonts";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { default: "Admin | MIVAYRA", template: "%s | MIVAYRA admin" }, robots: { index: false, follow: false } };
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={fontVars}><body className="text-base">{children}<Toaster position="top-right" richColors toastOptions={{ style: { fontFamily: "inherit", fontSize: "1rem", borderRadius: 2 } }} /></body></html>;
}
