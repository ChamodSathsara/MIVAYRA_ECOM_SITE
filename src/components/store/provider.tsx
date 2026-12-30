"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { addToCart, toggleWishlist, type Fail } from "@/server/actions/store";
import { href, makeT, pick, type Locale, type Messages, type T } from "@/i18n";
import { track } from "./analytics";

type Me = { signedIn: boolean; google: boolean; name: string | null; staff: boolean; wishlist: string[]; cart: number; ready: boolean };
type Ctx = {
  locale: Locale; t: T; tx: (en?: string | null, si?: string | null) => string; to: (path: string) => string; whatsapp: string; me: Me;
  setCart: (n: number) => void; reload: () => void; toggleWish: (id: string) => void; add: (variantId: string, qty: number, info?: { name: string; price: number; id: string }) => Promise<boolean>; explain: (f: Fail) => string;
};
const Store = createContext<Ctx | null>(null);
export const useStore = () => {
  const c = useContext(Store);
  if (!c) throw new Error("StoreProvider is missing");
  return c;
};

export function StoreProvider({ locale, messages, whatsapp, children }: { locale: Locale; messages: Messages; whatsapp: string; children: React.ReactNode }) {
  const [me, setMe] = useState<Me>({ signedIn: false, google: false, name: null, staff: false, wishlist: [], cart: 0, ready: false });
  const [, start] = useTransition();
  const t = useMemo(() => makeT(messages), [messages]);
  const reload = useCallback(() => {
    fetch("/api/me").then((r) => r.json()).then((d) => setMe({ ...d, ready: true })).catch(() => {});
  }, []);
  useEffect(reload, [reload]);

  const value = useMemo<Ctx>(() => {
    const to = (p: string) => href(locale, p);
    const explain = (f: Fail) => t(f.error, f.vars);
    return {
      locale, t, to, whatsapp, me, reload, explain, tx: (en, si) => pick(locale, en, si),
      setCart: (n) => setMe((m) => ({ ...m, cart: n })),
      toggleWish: (id) => {
        const flip = () => setMe((m) => ({ ...m, wishlist: m.wishlist.includes(id) ? m.wishlist.filter((x) => x !== id) : [id, ...m.wishlist] }));
        flip();
        start(async () => {
          const r = await toggleWishlist(id).catch(() => null);
          if (!r?.ok) { flip(); toast.error(t("error.generic")); } else toast(t(r.saved ? "product.saved" : "product.unsaved"));
        });
      },
      add: async (variantId, qty, info) => {
        const r = await addToCart(variantId, qty).catch(() => null);
        if (!r?.ok) { toast.error(r ? explain(r) : t("error.generic")); return false; }
        setMe((m) => ({ ...m, cart: r.count }));
        toast.success(t("product.added"), { action: <Link className="ml-auto whitespace-nowrap underline underline-offset-4" href={to("/cart")}>{t("cart.title")}</Link> });
        if (info) track("add_to_cart", { currency: "LKR", value: info.price * qty, items: [{ item_id: info.id, item_name: info.name, price: info.price, quantity: qty }] });
        return true;
      },
    };
  }, [locale, t, whatsapp, me, reload]);
  return <Store.Provider value={value}>{children}</Store.Provider>;
}

export const waLink = (number: string, text: string) => `https://wa.me/${number.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
