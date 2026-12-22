import "./globals.css";
import type { Metadata } from "next";
import { fontVars } from "./fonts";
import { Emblem } from "@/components/store/emblem";

export const metadata: Metadata = { title: "Page not found | MIVAYRA", robots: { index: false } };
export default function GlobalNotFound() {
  return (
    <html lang="en" className={fontVars}>
      <body className="on-dark grid min-h-dvh place-items-center !bg-wine p-6 text-center text-ivory">
        <main><Emblem className="mx-auto h-20 w-auto text-gold" /><h1 className="display mt-8 text-4xl text-gold">We can’t find that page</h1><p className="mt-4"><a className="link" href="/">Go to the home page</a></p></main>
      </body>
    </html>
  );
}
