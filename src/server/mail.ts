import "server-only";
import nodemailer from "nodemailer";
import { after } from "next/server";
import { SITE_URL } from "./seo";

export const mailReady = () => !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

/** Never throws: an email problem must not undo an order. Returns whether it was sent. */
export async function sendMail(to: string, subject: string, lines: string[], button?: { label: string; url: string }) {
  if (!mailReady()) return false;
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
  try {
    const port = Number(process.env.SMTP_PORT || 587);
    await nodemailer.createTransport({ host: process.env.SMTP_HOST, port, secure: port === 465, auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } }).sendMail({
      from: process.env.MAIL_FROM, to, subject,
      text: [...lines, button ? `${button.label}: ${button.url}` : ""].join("\n\n"),
      html: `<div style="background:#FFF9F5;padding:32px;font-family:Georgia,serif;color:#211B1D"><p style="font-size:22px;color:#520E27;letter-spacing:3px">MIVAYRA</p>${lines.map((l) => `<p style="font-size:16px;line-height:1.6">${esc(l)}</p>`).join("")}${button ? `<p><a href="${esc(button.url)}" style="background:#520E27;color:#E9CF96;padding:12px 24px;text-decoration:none;display:inline-block">${esc(button.label)}</a></p>` : ""}</div>`,
    });
    return true;
  } catch (e) {
    console.error("Email failed", e);
    return false;
  }
}

/** Sent once, when a customer account is created (form or Google). Runs after the response so that signing up stays fast. */
export function sendWelcome(to: string, name: string) {
  after(() =>
    sendMail(to, "Welcome to MIVAYRA", [
      `Hello ${name},`,
      "Your MIVAYRA account is ready. You can now keep a wishlist, save your addresses and follow every order in one place.",
      "Every parcel comes in plain outer packaging.",
    ], { label: "Go to your account", url: `${SITE_URL}/account` }),
  );
}
