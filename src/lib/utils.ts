import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

const lkr = new Intl.NumberFormat("en-LK", { maximumFractionDigits: 0 });
/** All money in the system is stored as whole rupees. */
export const money = (amount: number) => `Rs. ${lkr.format(Math.round(amount))}`;

export const TIME_ZONE = "Asia/Colombo";
export const formatDate = (d: Date | string, locale = "en", withTime = false) =>
  new Date(d).toLocaleString(locale === "si" ? "si-LK" : "en-GB", {
    timeZone: TIME_ZONE,
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}),
  });

export const slugify = (text: string) =>
  text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 90);

export const stripHtml = (html: string) =>
  html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

/** Sri Lankan mobile/landline → 94XXXXXXXXX, or null when it cannot be one. */
export function normalisePhone(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  const local = digits.startsWith("94") ? digits.slice(2) : digits.startsWith("0") ? digits.slice(1) : digits;
  return /^[1-9]\d{8}$/.test(local) ? `94${local}` : null;
}

export const DISTRICTS = [
  "Ampara", "Anuradhapura", "Badulla", "Batticaloa", "Colombo", "Galle", "Gampaha", "Hambantota", "Jaffna",
  "Kalutara", "Kandy", "Kegalle", "Kilinochchi", "Kurunegala", "Mannar", "Matale", "Matara", "Monaragala",
  "Mullaitivu", "Nuwara Eliya", "Polonnaruwa", "Puttalam", "Ratnapura", "Trincomalee", "Vavuniya",
] as const;

/** The date in Colombo as YYYY-MM-DD. */
export const colomboDay = (d: Date = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(d);
/** Midnight in Colombo (UTC+05:30, no daylight saving) for a YYYY-MM-DD day. */
export const dayStart = (day: string) => new Date(`${day}T00:00:00+05:30`);
export const dayEnd = (day: string) => new Date(dayStart(day).getTime() + 86_400_000);
