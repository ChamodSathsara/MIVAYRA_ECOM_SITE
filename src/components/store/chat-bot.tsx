"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { MessageSquareText, Send, X } from "lucide-react";
import { Img } from "@/components/image";
import { useStore, waLink } from "./provider";
import { cn, money } from "@/lib/utils";

type Card = { slug: string; name: string; code: string | null; price: number; was: number | null; image: string | null; inStock: boolean; isFree: boolean };
type Msg = { from: "bot" | "me"; text: string; products?: Card[]; whatsapp?: boolean; link?: { href: string; label: string } };

const START_CHIPS = ["Prices", "Offers and discounts", "Delivery charges", "මිල ගණන්", "වට්ටම් සහ ඕෆර්", "ගෙවීම් ක්‍රම"];
const HELLO: Msg = {
  from: "bot",
  text: "Hi! I'm the MIVAYRA assistant. Ask me about prices, offers, delivery, payment or sizes.\n\nආයුබෝවන්! සිංහලෙන් හෝ English වලින් අහන්න.",
};
const KEY = "mivayra-chat";

/** The shop assistant: a chat window that opens from a button just above the WhatsApp button. */
export function ChatBot() {
  const { to, whatsapp } = useStore();
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([HELLO]);
  const [chips, setChips] = useState<string[]>(START_CHIPS);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  // Keep the conversation while the customer moves between pages.
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
      if (Array.isArray(saved?.msgs) && saved.msgs.length) { setMsgs(saved.msgs); setChips(saved.chips ?? START_CHIPS); }
    } catch {}
  }, []);
  useEffect(() => {
    try { sessionStorage.setItem(KEY, JSON.stringify({ msgs: msgs.slice(-30), chips })); } catch {}
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" });
  }, [msgs, chips, busy]);
  useEffect(() => {
    if (!open) return;
    input.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, [open]);

  async function ask(q: string) {
    const message = q.trim().slice(0, 300);
    if (!message || busy) return;
    setText("");
    setMsgs((m) => [...m, { from: "me", text: message }]);
    setBusy(true);
    try {
      const res = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message }) });
      if (!res.ok) throw new Error();
      const r = await res.json();
      setMsgs((m) => [...m, { from: "bot", text: r.text, products: r.products, whatsapp: r.whatsapp, link: r.link }]);
      if (Array.isArray(r.chips)) setChips(r.chips);
    } catch {
      setMsgs((m) => [...m, { from: "bot", text: "Sorry, something went wrong. Please try again, or message us on WhatsApp.", whatsapp: true }]);
    } finally {
      setBusy(false);
    }
  }

  const waHref = whatsapp ? waLink(whatsapp, "Hi MIVAYRA, I have a question.") : null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? "Close the shop assistant" : "Ask the shop assistant"}
        aria-expanded={open}
        title="Ask us anything"
        className={cn(
          "fixed right-4 z-30 grid size-14 place-items-center rounded-full bg-burgundy text-gold shadow-[0_10px_25px_-8px_rgb(0_0_0/0.45)] transition-transform duration-300 hover:scale-110 focus-visible:scale-110 sm:right-6 sm:size-16",
          whatsapp ? "bottom-[5.5rem] sm:bottom-[6.5rem]" : "bottom-4 sm:bottom-6",
        )}
      >
        {open ? <X className="size-7" /> : <MessageSquareText className="size-7 sm:size-8" />}
        {!open && <span aria-hidden="true" className="absolute top-0.5 right-0.5 size-3.5 rounded-full border-2 border-white bg-gold" />}
      </button>

      {open && (
        <section
          role="dialog"
          aria-label="Shop assistant"
          className={cn(
            "fixed right-3 z-40 flex w-[min(390px,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-xl border border-line bg-ivory shadow-[0_25px_60px_-15px_rgb(0_0_0/0.45)] sm:right-6",
            whatsapp ? "bottom-[10rem] h-[min(560px,calc(100dvh-11rem))] sm:bottom-[11.5rem] sm:h-[min(580px,calc(100dvh-12.5rem))]" : "bottom-[5.5rem] h-[min(560px,calc(100dvh-7rem))]",
          )}
        >
          <header className="flex items-center gap-3 bg-burgundy px-4 py-3 text-gold">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-gold/15 font-display text-lg">M</span>
            <div className="min-w-0 flex-1">
              <p className="font-display text-lg leading-tight">MIVAYRA assistant</p>
              <p className="text-sm text-gold/75">English · සිංහල · replies instantly</p>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="grid size-10 place-items-center rounded-full hover:bg-gold/15"><X className="size-5" /></button>
          </header>

          <div ref={list} className="flex-1 space-y-3 overflow-y-auto px-3 py-4" aria-live="polite">
            {msgs.map((m, i) => (
              <div key={i} className={cn("flex", m.from === "me" ? "justify-end" : "justify-start")}>
                <div className={cn("max-w-[88%] space-y-2", m.from === "me" && "items-end")}>
                  <p className={cn("whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-[0.95rem] leading-relaxed", m.from === "me" ? "rounded-br-sm bg-burgundy text-ivory" : "rounded-bl-sm border border-line bg-white text-charcoal")}>{m.text}</p>
                  {m.products && m.products.length > 0 && (
                    <ul className="space-y-1.5">
                      {m.products.map((p) => (
                        <li key={p.slug}>
                          <Link href={to(`/product/${p.slug}`)} onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-lg border border-line bg-white p-2 hover:border-burgundy">
                            <span className="relative size-14 shrink-0 overflow-hidden rounded-md bg-blush">{p.image && <Img src={p.image} alt="" fill sizes="56px" className="object-cover" />}</span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[0.95rem] font-medium">{p.name}</span>
                              <span className="block text-sm">
                                {p.isFree ? <b className="text-burgundy">FREE</b> : <b className="text-burgundy">{money(p.price)}</b>}
                                {!p.isFree && p.was && p.was > p.price && <s className="ml-1.5 text-muted">{money(p.was)}</s>}
                                {!p.inStock && <span className="ml-1.5 text-danger">Sold out</span>}
                              </span>
                              {p.code && <span className="block text-xs tracking-wide text-muted">{p.code}</span>}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                  {m.link && <Link href={to(m.link.href)} onClick={() => setOpen(false)} className="inline-block text-sm font-medium text-burgundy underline underline-offset-4">{m.link.label} →</Link>}
                  {m.whatsapp && waHref && (
                    <a href={waHref} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[#25D366] px-4 text-sm font-semibold text-white">Chat on WhatsApp</a>
                  )}
                </div>
              </div>
            ))}
            {busy && (
              <div className="flex gap-1 rounded-2xl rounded-bl-sm border border-line bg-white px-4 py-3.5 w-fit" aria-label="Typing">
                {[0, 1, 2].map((d) => <span key={d} className="size-2 animate-bounce rounded-full bg-muted" style={{ animationDelay: `${d * 150}ms` }} />)}
              </div>
            )}
          </div>

          <div className="border-t border-line bg-white">
            <div className="flex gap-2 overflow-x-auto px-3 pt-2.5 pb-1 [scrollbar-width:none]">
              {chips.map((c) => (
                <button key={c} type="button" onClick={() => ask(c)} disabled={busy} className="shrink-0 rounded-full border border-burgundy/30 px-3 py-1.5 text-sm text-burgundy hover:bg-blush disabled:opacity-50">{c}</button>
              ))}
            </div>
            <form onSubmit={(e) => { e.preventDefault(); ask(text); }} className="flex items-center gap-2 p-3">
              <input
                ref={input}
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={300}
                placeholder="Type your question… / ප්‍රශ්නය ලියන්න"
                aria-label="Your question"
                className="field min-h-11 flex-1 rounded-full border border-line bg-ivory px-4 text-[0.95rem]"
              />
              <button type="submit" disabled={busy || !text.trim()} aria-label="Send" className="grid size-11 shrink-0 place-items-center rounded-full bg-burgundy text-gold disabled:opacity-40"><Send className="size-5" /></button>
            </form>
          </div>
        </section>
      )}
    </>
  );
}
