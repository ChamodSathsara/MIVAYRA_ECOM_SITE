export type GiftAnswer = { labelEn: string; labelSi?: string; tags?: string; maxPrice?: number | string };
export type Scorable = { id: string; tags: string[]; price: number; soldCount: number; ratingAvg: number; inStock: boolean };

/** Scores products by the tags of the chosen answers; the tightest budget chosen is a hard limit. */
export function findGifts<T extends Scorable>(items: T[], answers: GiftAnswer[], take = 8): T[] {
  const wanted = answers.flatMap((a) => (a.tags ?? "").split(",").map((t) => t.trim().toLowerCase()).filter(Boolean));
  const budgets = answers.map((a) => Number(a.maxPrice) || 0).filter(Boolean);
  const max = budgets.length ? Math.min(...budgets) : Infinity;
  return items
    .filter((i) => i.inStock && i.price <= max)
    .map((i) => {
      const tags = i.tags.map((t) => t.toLowerCase());
      return { i, score: wanted.filter((w) => tags.includes(w)).length * 10 + Math.min(i.soldCount, 50) / 25 + i.ratingAvg / 5 };
    })
    .filter((x) => !wanted.length || x.score >= 10)
    .sort((a, b) => b.score - a.score)
    .slice(0, take)
    .map((x) => x.i);
}
