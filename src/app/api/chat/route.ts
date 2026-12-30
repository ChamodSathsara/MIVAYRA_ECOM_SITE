import { z } from "zod";
import { answer, type BotFacts } from "@/lib/chatbot";
import { payhereReady } from "@/lib/payhere";
import { getCatalog, getCategories, getPromotions, getSettings, getZones } from "@/server/data";

const body = z.object({ message: z.string().max(300) });

/** The shop assistant: answers from the shop's own data, so it costs nothing to run. */
export async function POST(req: Request) {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Bad request" }, { status: 400 });

  const [items, cats, promos, zones, s] = await Promise.all([getCatalog(), getCategories(), getPromotions(), getZones(), getSettings()]);
  const now = Date.now();
  const live = promos.filter((p) => (!p.startsAt || Date.parse(p.startsAt) <= now) && (!p.endsAt || Date.parse(p.endsAt) >= now));
  const cfg = s.checkout;

  const facts: BotFacts = {
    products: items.map((p) => ({
      slug: p.slug, name: p.nameEn, code: p.code, price: p.price, was: p.was, off: p.off, image: p.images[0]?.url ?? null,
      inStock: p.inStock, isFree: p.isFree, sizes: p.sizes, colors: p.colors.map((c) => c.name),
      words: [...p.tags, ...p.keywords, ...p.categoryNames, ...p.colors.map((c) => c.name), p.shortEn ?? ""].join(" "),
    })),
    promos: live.map((p) => ({ name: p.nameEn, percent: p.percent, category: cats.find((c) => c.id === p.categoryId)?.nameEn ?? null })),
    zones: zones.map((z) => ({ name: z.name, fee: z.fee, freeOver: z.freeOver, eta: z.etaEn })),
    pay: { cod: cfg.codEnabled, bank: cfg.bankEnabled && !!cfg.bankDetails.trim(), card: cfg.payhereEnabled && payhereReady() },
    returnDays: cfg.returnDays,
    whatsapp: !!s.store.whatsapp.replace(/\D/g, ""),
  };

  const r = answer(parsed.data.message, facts);
  return Response.json({
    ...r,
    // The browser only needs what it shows on a product card.
    products: r.products?.map(({ slug, name, code, price, was, image, inStock, isFree }) => ({ slug, name, code, price, was, image, inStock, isFree })),
  });
}
