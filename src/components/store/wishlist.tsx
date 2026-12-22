"use client";
import { ProductGrid } from "./bits";
import { useStore } from "./provider";
import type { CatalogItem } from "@/server/data";
export function WishlistGrid({ items }: { items: CatalogItem[] }) {
  const { me } = useStore();
  return <ProductGrid items={me.ready ? items.filter((i) => me.wishlist.includes(i.id)) : items} />;
}
