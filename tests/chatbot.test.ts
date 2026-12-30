import { describe, expect, it } from "vitest";
import { answer, type BotFacts } from "@/lib/chatbot";

const p = (o: Partial<BotFacts["products"][number]>) => ({
  slug: "x", name: "X", code: null, price: 1000, was: null, off: 0, image: null, inStock: true, isFree: false, sizes: ["S", "M"], colors: [], words: "", ...o,
});
const facts: BotFacts = {
  products: [
    p({ slug: "ruby", name: "Ruby Lace Garter Set", code: "MV-007", price: 4990, words: "lace lingerie burgundy red" }),
    p({ slug: "noir", name: "Midnight Noir Lace Bodysuit", code: "MV-1003", price: 4990, inStock: false, words: "black bodysuit" }),
    p({ slug: "robe", name: "Ivory Pearl Satin Robe", code: "MV-1001", price: 4390, was: 5490, off: 20, words: "bridal robe ivory" }),
  ],
  promos: [],
  zones: [{ name: "Colombo", fee: 350, freeOver: 5000, eta: "1–2 days" }],
  pay: { cod: true, bank: true, card: false },
  returnDays: 7,
  whatsapp: true,
};

describe("shop assistant", () => {
  it("finds a product by code and gives its price", () => {
    const r = answer("MV-007 price?", facts);
    expect(r.products?.[0].slug).toBe("ruby");
    expect(r.text).toContain("Rs. 4,990");
  });
  it("answers Sinhala in Sinhala", () => {
    const r = answer("ඩිලිවරි ගාස්තු කීයද?", facts);
    expect(r.text).toMatch(/ඩිලිවරි/);
    expect(r.text).toContain("Rs. 350");
  });
  it("treats Singlish as Sinhala and matches colour words", () => {
    const r = answer("kalu ekak thiyenawada", facts);
    expect(r.products?.[0].slug).toBe("noir");
    expect(r.text).toMatch(/ඉවරයි/);
  });
  it("lists offers", () => {
    const r = answer("any discounts?", facts);
    expect(r.text).toContain("20% off");
    expect(r.text).toContain("Free delivery on orders over Rs. 5,000");
  });
  it("lists only payment methods that are on", () => {
    const r = answer("how can I pay", facts);
    expect(r.text).toContain("Cash on delivery");
    expect(r.text).not.toContain("PayHere");
  });
  it("offers WhatsApp when it doesn't understand", () => {
    expect(answer("qwerty zzz", facts).whatsapp).toBe(true);
  });
});
