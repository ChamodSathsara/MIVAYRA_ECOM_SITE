import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { can, currentUser } from "@/server/auth";
import { Badge, type Tone } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import type { Permission } from "@/lib/permissions";
import { cn } from "@/lib/utils";

/** Guards every admin screen. Actions check permissions again on their own. */
export async function guard(...any: Permission[]) {
  const user = await currentUser();
  if (user?.role !== "STAFF") redirect("/admin/login");
  if (any.length && !any.some((p) => can(user, p))) notFound();
  return user;
}
export const Head = ({ title, intro, action, back }: { title: string; intro?: React.ReactNode; action?: React.ReactNode; back?: { href: string; label: string } }) => (
  <div className="mb-7"><>{back && <Link href={back.href} className="link text-muted">{back.label}</Link>}</><div className="flex flex-wrap items-center justify-between gap-3"><h1 className="font-display text-3xl">{title}</h1><div className="flex flex-wrap gap-2">{action}</div></div>{intro && <p className="mt-2 max-w-3xl text-muted">{intro}</p>}</div>
);
export const Panel = ({ title, children, className, action }: { title?: string; children: React.ReactNode; className?: string; action?: React.ReactNode }) => (
  <section className={cn("border bg-white p-5", className)}>{title && <div className="mb-4 flex items-center justify-between gap-3"><h2 className="font-display text-xl">{title}</h2>{action}</div>}{children}</section>
);
export const DataTable = ({ head, children, empty, right = [] }: { head: string[]; children: React.ReactNode[]; empty: React.ReactNode; right?: number[] }) => children.length ? (
  <div className="overflow-x-auto border bg-white"><table className="w-full text-left text-[0.98rem] [&_td]:px-3 [&_td]:py-2.5 [&_tr]:border-b [&_tbody_tr:last-child]:border-0 [&_tbody_tr:hover]:bg-ivory"><thead className="bg-blush/70"><tr>{head.map((h, i) => <th key={i} scope="col" className={cn("whitespace-nowrap px-3 py-2 font-medium", right.includes(i) && "text-right")}>{h || <span className="sr-only">Actions</span>}</th>)}</tr></thead><tbody>{children}</tbody></table></div>
) : <div className="border bg-white px-6 py-12 text-center text-muted">{empty}</div>;
export const LinkButton = ({ href, children, variant }: { href: string; children: React.ReactNode; variant?: "outline" | "default" }) => <Link href={href} className={buttonVariants({ size: "sm", variant })}>{children}</Link>;

const TONES: Record<string, Tone> = { PENDING: "warn", REVIEW: "warn", REQUESTED: "warn", DRAFT: "neutral", UNPAID: "neutral", CONFIRMED: "brand", PACKED: "brand", SHIPPED: "brand", ORDERED: "brand", SCHEDULED: "warn", DELIVERED: "ok", PAID: "ok", ACTIVE: "ok", APPROVED: "ok", RECEIVED: "ok", PUBLISHED: "ok", CANCELLED: "bad", FAILED: "bad", REJECTED: "bad", RETURNED: "bad", REFUNDED: "bad", PARTIALLY_REFUNDED: "warn" };
const WORDS: Record<string, string> = { PENDING: "New", REVIEW: "Slip to check", UNPAID: "Not paid", COD: "Cash on delivery", BANK_TRANSFER: "Bank transfer", PAYHERE: "PayHere", CTA: "CTA" };
export const say = (s: string) => WORDS[s] ?? (s.charAt(0) + s.slice(1).toLowerCase()).replace(/_/g, " ");
export const Status = ({ s }: { s: string }) => <Badge tone={TONES[s] ?? "neutral"}>{say(s)}</Badge>;
export const PAGE = 30;
export const pageOf = (q: Record<string, string | undefined>) => Math.max(1, Math.floor(Number(q.page)) || 1);
