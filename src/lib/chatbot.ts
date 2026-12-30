/**
 * The shop assistant's answer engine. It needs no AI service: it reads the question in English,
 * Sinhala or Singlish, works out what is being asked, and answers from the shop's own data
 * (products, offers, delivery zones, payment methods). Replies are in Sinhala when the question
 * is in Sinhala or Singlish, otherwise in English.
 */

export type BotProduct = {
  slug: string; name: string; code: string | null; price: number; was: number | null; off: number;
  image: string | null; inStock: boolean; isFree: boolean; sizes: string[]; colors: string[];
  /** Words to match the question against: name, tags, keywords, categories, colours. */
  words: string;
};
export type BotFacts = {
  products: BotProduct[];
  promos: { name: string; percent: number; category: string | null }[];
  zones: { name: string; fee: number; freeOver: number | null; eta: string }[];
  pay: { cod: boolean; bank: boolean; card: boolean };
  returnDays: number;
  whatsapp: boolean;
};
export type BotReply = { text: string; products?: BotProduct[]; chips: string[]; whatsapp?: boolean; link?: { href: string; label: string } };
type Lang = "en" | "si";
type Intent = "greet" | "thanks" | "offer" | "price" | "delivery" | "payment" | "size" | "stock" | "returns" | "human" | "free" | "browse" | "code";

const SINHALA = /[\u0D80-\u0DFF]/;
// Common Singlish words: a question written with these gets a Sinhala reply.
const SINGLISH = /\b(mokakda|mokadda|monawada|monada|kiyada|kiyadha|keeyada|thiyenawada|thiyanawada|thiyenwada|thiyeda|denna|puluwanda|puluwan|oni|ona|mata|mage|kohomada|kohomd|karanne|karanna|gewanna|gewanne|gana|ganan|mila|wattam|wattamak|adu|nomile|nikan|aththa|nedda|neda|ewanna|yawanna|dawas|keeyak|kiyak|thiyena|tiyena|denawada|ayubowan|isthuthi|sthuthi|hari|elakiri|wenawada|wenne|ekak|eka|nisa|nam|kalu|rathu|sudu)\b/i;

const WORDS: Record<Intent, RegExp> = {
  greet: /\b(hi|hii+|hello|helo|hey|hai|good (morning|evening|afternoon)|ayubowan|kohomada|kohomd)\b|ආයුබෝවන්|හායි|හලෝ|කොහොමද/i,
  thanks: /\b(thanks?|thank you|thx|ty|isthuthi|sthuthi|elakiri)\b|ස්තූතියි|ස්තුතියි/i,
  offer: /\b(offers?|discounts?|sales?|promo(tion)?s?|coupons?|deals?|wattam(ak)?|adu karala|special)\b|%|වට්ටම්|ඕෆර්|අඩු කරලා|ඩිස්කවුන්ට්|සේල්/i,
  price: /\b(prices?|cost|how much|rs\.?|rupees?|lkr|kiyada|kiyadha|keeyada|gana|ganan|mila|cheap(est)?|budget)\b|මිල|කීයද|ගාන|ගණන|රුපියල්/i,
  delivery: /\b(deliver(y|ed)?|shipping|ship|courier|post|ewanna|yawanna|dawas|days?|islandwide|island wide|colombo|district)\b|ඩිලිවරි|යවන්න|එවන්න|දවස්|කුරියර්|බෙදාහැරීම/i,
  payment: /\b(pay(ment)?s?|cod|cash|card|visa|master|bank|transfer|slip|payhere|gewanna|gewanne|online)\b|ගෙවන්න|ගෙවීම|කාඩ්|බැංකු|කෑෂ්|සල්ලි/i,
  size: /\b(sizes?|fit(ting)?|measure(ment)?s?|small|medium|large|xl|xxl|bust|waist|hips?)\b|සයිස්|ප්‍රමාණ|ප්රමාණ/i,
  stock: /\b(stock|available|availability|in stock|sold out|thiyenawada|thiyanawada|thiyenwada|thiyeda|iwarada)\b|තියෙනවද|තියනවද|ඉවරද|ස්ටොක්/i,
  returns: /\b(returns?|exchange|refund|change size|maru|maaru)\b|මාරු|ආපසු|රිෆන්ඩ්/i,
  human: /\b(whatsapp|call|phone|contact|talk|agent|human|person|admin|number|katha)\b|කතා|ඇමතුම්|වට්ස්ඇප්|නම්බර්/i,
  free: /\b(free|nomile|nikan)\b|නොමිලේ|නිකන්|ෆ්‍රී/i,
  browse: /\b(products?|items?|collection|show( me)?|what do you (have|sell)|catalog(ue)?|new|latest|best ?sellers?|all)\b|බඩු|නිෂ්පාදන|මොනවද තියෙන්නේ|පෙන්නන්න/i,
  code: /\bmv[\s-]?\d{2,5}\b/i,
};

// Sinhala and Singlish words for colours and pieces, mapped to the English the products use.
const SYNONYMS: [RegExp, string][] = [
  [/කළු|කලු|\bkalu\b/i, "black"], [/රතු|\brathu\b/i, "red burgundy"], [/සුදු|\bsudu\b/i, "white ivory"],
  [/රෝස|\brosa\b|\bpink\b/i, "pink rose"], [/නිල්|\bnil\b/i, "blue"], [/රන්|\bran\b|\bgold\b/i, "gold champagne"],
  [/ලේස්|\blace\b/i, "lace"], [/සැටින්|\bsatin\b/i, "satin"], [/රෝබ්|\brobe\b/i, "robe"],
  [/ගවුම|ඩ්‍රෙස්|\bdress\b|\bgawuma\b/i, "dress"], [/නයිටි|\bnighty\b|\bnightdress\b/i, "nightwear slip"],
  [/යට ඇඳුම්|\bunderwear\b|\blingerie\b/i, "lingerie set"], [/මනාලියන්|\bbridal\b|\bwedding\b|\bmagul\b/i, "bridal wedding"],
  [/තෑගි|\bgift\b|\bthagi\b/i, "gift"], [/\bparty\b/i, "party"], [/\bbra\b/i, "bra"],
];
const STOP = new Set("the a an and or for of to in on is are do does you your have has with me my i it this that what which how much price prices cost show any can get want need please pls plz eka ekak oni one ona mata mage thiyenawada thiyanawada kiyada mila gana denna puluwanda tell about item items product products size sizes stock available offer offers discount".split(" "));

export const money = (n: number) => `Rs. ${n.toLocaleString("en-LK")}`;
const lang = (q: string): Lang => (SINHALA.test(q) || SINGLISH.test(q) ? "si" : "en");

const CHIPS: Record<Lang, string[]> = {
  en: ["Prices", "Offers and discounts", "Delivery charges", "Payment methods", "Sizes", "Returns"],
  si: ["මිල ගණන්", "වට්ටම් සහ ඕෆර්", "ඩිලිවරි ගාස්තු", "ගෙවීම් ක්‍රම", "සයිස්", "මාරු කිරීම්"],
};

/** Products whose words best match the question, best first. */
function matchProducts(q: string, all: BotProduct[]): BotProduct[] {
  const code = q.match(/\bmv[\s-]?(\d{2,5})\b/i)?.[1] ?? q.match(/\b(\d{3,5})\b/)?.[1];
  if (code) {
    const hit = all.filter((p) => p.code && p.code.replace(/\D/g, "").replace(/^0+/, "") === code.replace(/^0+/, ""));
    if (hit.length) return hit;
  }
  let text = q.toLowerCase();
  for (const [re, en] of SYNONYMS) if (re.test(q)) text += ` ${en}`;
  const tokens = [...new Set(text.split(/[^a-z0-9]+/).filter((t) => t.length >= 3 && !STOP.has(t)))];
  if (!tokens.length) return [];
  return all
    .map((p) => {
      const hay = `${p.name} ${p.words}`.toLowerCase();
      const name = p.name.toLowerCase();
      const score = tokens.reduce((s, t) => s + (name.includes(t) ? 3 : hay.includes(t) ? 1 : 0), 0);
      return { p, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map((x) => x.p);
}

function priceLine(p: BotProduct, l: Lang) {
  if (p.isFree) return l === "si" ? "නොමිලේ" : "FREE";
  const was = p.was && p.was > p.price ? (l === "si" ? ` (කලින් ${money(p.was)}, ${p.off}% අඩුයි)` : ` (was ${money(p.was)}, ${p.off}% off)`) : "";
  return money(p.price) + was;
}
function describe(p: BotProduct, l: Lang) {
  const code = p.code ? ` [${p.code}]` : "";
  const stock = p.inStock ? "" : l === "si" ? " · දැනට ඉවරයි" : " · sold out";
  const sizes = p.sizes.length ? (l === "si" ? ` · සයිස්: ${p.sizes.join(", ")}` : ` · sizes ${p.sizes.join(", ")}`) : "";
  return `• ${p.name}${code}: ${priceLine(p, l)}${sizes}${stock}`;
}

function detect(q: string): Intent[] {
  const found = (Object.keys(WORDS) as Intent[]).filter((k) => WORDS[k].test(q));
  // "Free delivery" is a delivery question, not a free product question.
  if (found.includes("free") && found.includes("delivery")) return found.filter((k) => k !== "free");
  return found;
}

export function answer(raw: string, f: BotFacts): BotReply {
  const q = raw.trim().slice(0, 300);
  const l = lang(q);
  const si = l === "si";
  const chips = CHIPS[l];
  const intents = detect(q);
  const has = (i: Intent) => intents.includes(i);
  const shown = f.products.filter((p) => p.inStock).length ? f.products.filter((p) => p.inStock) : f.products;
  const found = matchProducts(q, f.products);
  const human = f.whatsapp;

  if (!q) return { text: si ? "ඔබට උදව් කරන්නේ කොහොමද?" : "How can I help you?", chips };

  // A named product (or code) comes first: answer about that product.
  if (found.length && !has("delivery") && !has("payment") && !has("returns")) {
    const one = found.length === 1 ? found[0] : null;
    let text = (si ? "මෙන්න ඔබ සොයන නිෂ්පාදන:\n" : "Here's what I found:\n") + found.map((p) => describe(p, l)).join("\n");
    if (one && has("stock")) text += "\n\n" + (one.inStock ? (si ? "ඔව්, මේක දැනට තියෙනවා." : "Yes, it's in stock right now.") : (si ? "සමාවෙන්න, මේක දැනට ඉවරයි. WhatsApp එකෙන් අහන්න, ආයෙ එනකොට කියන්නම්." : "Sorry, this one is sold out right now. Message us on WhatsApp and we'll tell you when it's back."));
    if (one && has("size") && one.sizes.length) text += "\n\n" + (si ? `තියෙන සයිස්: ${one.sizes.join(", ")}. හරි සයිස් එක හොයාගන්න size guide එක බලන්න.` : `Available sizes: ${one.sizes.join(", ")}. Check the size guide to find yours.`);
    return { text, products: found, chips, link: has("size") ? { href: "/size-guide", label: si ? "Size guide" : "Size guide" } : undefined };
  }

  if (has("offer") || (has("free") && !has("price"))) {
    const sale = f.products.filter((p) => p.off > 0 && p.was);
    const free = f.products.filter((p) => p.isFree);
    const zoneFree = f.zones.filter((z) => z.freeOver !== null).map((z) => z.freeOver as number);
    const lines: string[] = [];
    for (const p of f.promos) lines.push(si ? `• ${p.name}: ${p.percent}% වට්ටමක්${p.category ? ` (${p.category})` : ""}` : `• ${p.name}: ${p.percent}% off${p.category ? ` ${p.category}` : ""}`);
    if (zoneFree.length) lines.push(si ? `• ${money(Math.min(...zoneFree))} ට වැඩි ඇණවුම් වලට ඩිලිවරි නොමිලේ` : `• Free delivery on orders over ${money(Math.min(...zoneFree))}`);
    const list = [...free, ...sale].slice(0, 4);
    if (!lines.length && !list.length) return { text: si ? "දැනට විශේෂ වට්ටම් නැහැ. අලුත් ඕෆර් ගැන දැනගන්න අපිව Instagram, Facebook, TikTok වල follow කරන්න." : "There are no special offers running right now. Follow us on Instagram, Facebook and TikTok to hear about new ones.", chips };
    const head = si ? "දැනට තියෙන ඕෆර්:" : "Here are our current offers:";
    const items = list.length ? "\n\n" + (si ? "වට්ටම් / නොමිලේ ලැබෙන නිෂ්පාදන:\n" : "Pieces on offer:\n") + list.map((p) => describe(p, l)).join("\n") : "";
    return { text: `${head}\n${lines.join("\n")}${items}`.trim(), products: list.length ? list : undefined, chips };
  }

  if (has("delivery")) {
    if (!f.zones.length) return { text: si ? "අපි දිවයින පුරා ඩිලිවරි කරනවා. ගාස්තුව checkout එකේදී පෙන්වනවා." : "We deliver islandwide. The charge is shown at checkout.", chips };
    const rows = f.zones.map((z) => si ? `• ${z.name}: ${money(z.fee)} (${z.eta})${z.freeOver !== null ? `, ${money(z.freeOver)} ට වැඩි නම් නොමිලේ` : ""}` : `• ${z.name}: ${money(z.fee)} (${z.eta})${z.freeOver !== null ? `, free over ${money(z.freeOver)}` : ""}`);
    return { text: (si ? "අපි දිවයින පුරා ඩිලිවරි කරනවා. පාර්සලය සම්පූර්ණයෙන්ම රහසිගතව, නමක් හෝ ලේබලයක් නැතුව එවනවා.\n" : "We deliver islandwide in plain, discreet packaging.\n") + rows.join("\n"), chips, link: { href: "/pages/delivery", label: si ? "ඩිලිවරි විස්තර" : "Delivery details" } };
  }

  if (has("payment")) {
    const ways: string[] = [];
    if (f.pay.cod) ways.push(si ? "• Cash on delivery: පාර්සලය ලැබුණම ගෙවන්න" : "• Cash on delivery: pay when the parcel arrives");
    if (f.pay.bank) ways.push(si ? "• Bank transfer: checkout එකේ bank විස්තර පෙන්වනවා. ගෙවලා slip එක (photo/PDF) attach කරන්න. අපි check කරලා order එක confirm කරනවා" : "• Bank transfer: our bank details are shown at checkout. Attach your slip (photo or PDF) and we confirm the order once we've checked it");
    if (f.pay.card) ways.push(si ? "• Card (Visa / Mastercard): PayHere හරහා ආරක්ෂිතව ගෙවන්න" : "• Card (Visa / Mastercard): pay securely through PayHere");
    if (!ways.length) return { text: si ? "ගෙවීම් ක්‍රම ගැන WhatsApp එකෙන් අහන්න." : "Please ask us on WhatsApp about payment.", chips, whatsapp: human };
    return { text: (si ? "ගෙවන්න පුළුවන් ක්‍රම:\n" : "You can pay by:\n") + ways.join("\n"), chips };
  }

  if (has("returns")) {
    return {
      text: si
        ? `ලැබිලා දවස් ${f.returnDays}ක් ඇතුළත මාරු කරන්න හෝ ආපසු දෙන්න පුළුවන්. සෞඛ්‍ය හේතු නිසා යට ඇඳුම් ආපසු ගන්නේ ඇඳලා නැති, හෝදලා නැති, tags සහ hygiene liner එක තියෙනවා නම් විතරයි. දෝෂයක් තියෙනවා නම් පැය 48ක් ඇතුළත කියන්න.`
        : `You can exchange or return within ${f.returnDays} days of delivery. For hygiene reasons, intimate pieces can only come back unworn, unwashed, with tags and the hygiene liner in place. Tell us about a faulty item within 48 hours.`,
      chips, link: { href: "/pages/returns", label: si ? "Returns policy" : "Returns policy" },
    };
  }

  if (has("size")) {
    return { text: si ? "අපේ නිෂ්පාදන S, M, L, XL සයිස් වලින් තියෙනවා. ඔබේ මිනුම් වලට හරියන සයිස් එක size guide එකෙන් හොයාගන්න. නිෂ්පාදනයේ නම කිව්වොත් ඒකේ සයිස් කියන්නම්." : "Most pieces come in S, M, L and XL. Use the size guide to match your measurements, or tell me a product name and I'll list its sizes.", chips, link: { href: "/size-guide", label: "Size guide" } };
  }

  if (has("price") || has("browse") || has("stock") || has("free")) {
    const list = [...shown].sort((a, b) => a.price - b.price).slice(0, 4);
    if (!list.length) return { text: si ? "අලුත් එකතුව ඉක්මනින්ම එනවා!" : "Our new collection is coming soon!", chips };
    const prices = shown.filter((p) => !p.isFree).map((p) => p.price);
    const range = prices.length ? (si ? `අපේ මිල ගණන් ${money(Math.min(...prices))} සිට ${money(Math.max(...prices))} දක්වා.` : `Our prices run from ${money(Math.min(...prices))} to ${money(Math.max(...prices))}.`) : "";
    return { text: `${range}\n${si ? "සමහර නිෂ්පාදන:" : "A few pieces:"}\n${list.map((p) => describe(p, l)).join("\n")}\n\n${si ? "නිෂ්පාදනයක නම හෝ code එක (උදා: MV-007) type කරන්න." : "Type a product name or code (e.g. MV-007) for its details."}`.trim(), products: list, chips, link: { href: "/shop", label: si ? "සියල්ල බලන්න" : "Shop all" } };
  }

  if (has("human")) return { text: si ? "අපේ කණ්ඩායම එක්ක කෙලින්ම කතා කරන්න WhatsApp බොත්තම ඔබන්න." : "Tap the WhatsApp button to chat with our team directly.", chips, whatsapp: human };
  if (has("thanks")) return { text: si ? "ස්තූතියි! තව මොනවා හරි දැනගන්න ඕනද?" : "You're welcome! Anything else I can help with?", chips };
  if (has("greet")) return { text: si ? "ආයුබෝවන්! මම MIVAYRA සහායකයා. මිල, වට්ටම්, ඩිලිවරි, ගෙවීම් හෝ සයිස් ගැන අහන්න." : "Hi! I'm the MIVAYRA assistant. Ask me about prices, offers, delivery, payment or sizes.", chips };

  return {
    text: si ? "සමාවෙන්න, ඒක මට තේරුණේ නැහැ. පහළ තියෙන එකක් තෝරන්න, නැත්නම් WhatsApp එකෙන් අපේ කණ්ඩායමෙන් අහන්න." : "Sorry, I didn't quite get that. Pick one of the options below, or ask our team on WhatsApp.",
    chips, whatsapp: human,
  };
}
