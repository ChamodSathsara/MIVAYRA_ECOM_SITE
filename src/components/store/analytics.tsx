"use client";
import Script from "next/script";
import { useEffect, useState } from "react";
import { useStore } from "./provider";
import { Button } from "@/components/ui/button";

type Item = { item_id: string; item_name: string; price: number; quantity?: number };
type W = Window & { gtag?: (...a: unknown[]) => void; fbq?: (...a: unknown[]) => void };
const FB: Record<string, string> = { view_item: "ViewContent", add_to_cart: "AddToCart", begin_checkout: "InitiateCheckout", purchase: "Purchase" };

/** Does nothing until the visitor has accepted cookies, because the tags aren't loaded before that. */
export function track(event: string, data: { currency: "LKR"; value: number; items: Item[]; transaction_id?: string }) {
  const w = window as W;
  w.gtag?.("event", event, data);
  if (FB[event]) w.fbq?.("track", FB[event], { currency: data.currency, value: data.value, content_ids: data.items.map((i) => i.item_id), content_type: "product" });
}
export function TrackView({ event, data }: { event: string; data: Parameters<typeof track>[1] }) {
  const key = JSON.stringify(data);
  useEffect(() => {
    if (event === "purchase") {
      const k = `sent-${data.transaction_id}`;
      try { if (localStorage.getItem(k)) return; localStorage.setItem(k, "1"); } catch {}
    }
    const id = setTimeout(() => track(event, JSON.parse(key)), 1200);
    return () => clearTimeout(id);
  }, [event, key, data.transaction_id]);
  return null;
}

export function Analytics({ gaId, pixelId }: { gaId: string; pixelId: string }) {
  const { t } = useStore();
  const [choice, setChoice] = useState<string | null>("wait");
  useEffect(() => { try { setChoice(localStorage.getItem("mv-consent")); } catch { setChoice("no"); } }, []);
  const ga = /^G-[A-Z0-9]+$/.test(gaId) ? gaId : "", px = /^\d+$/.test(pixelId) ? pixelId : "";
  if (!ga && !px) return null;
  const decide = (v: string) => { try { localStorage.setItem("mv-consent", v); } catch {} setChoice(v); };
  if (choice === null)
    return (
      <div role="region" aria-label="Cookies" className="fixed inset-x-3 bottom-3 z-40 mx-auto max-w-xl border bg-white p-4 shadow-xl sm:inset-x-auto sm:left-5">
        <p>{t("consent.text")}</p>
        <div className="mt-3 flex gap-2"><Button size="sm" onClick={() => decide("yes")}>{t("consent.yes")}</Button><Button size="sm" variant="outline" onClick={() => decide("no")}>{t("consent.no")}</Button></div>
      </div>
    );
  if (choice !== "yes") return null;
  return (
    <>
      {ga && <><Script src={`https://www.googletagmanager.com/gtag/js?id=${ga}`} strategy="lazyOnload" /><Script id="ga" strategy="lazyOnload">{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}window.gtag=gtag;gtag('js',new Date());gtag('config','${ga}');`}</Script></>}
      {px && <Script id="fb" strategy="lazyOnload">{`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${px}');fbq('track','PageView');`}</Script>}
    </>
  );
}
