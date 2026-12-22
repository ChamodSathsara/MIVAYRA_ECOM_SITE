import { Listing } from "./listing";
import { filterCatalog, type ListingQuery } from "@/lib/search";
import { bySize, type CatalogItem } from "@/server/data";

export const FILTER_KEYS = ["q", "size", "color", "min", "max", "sale", "stock", "sort"] as const;
export function ListPage({ scope, query, base }: { scope: CatalogItem[]; query: ListingQuery; base: string }) {
  const r = filterCatalog(scope, query);
  const facets = {
    sizes: [...new Set(scope.flatMap((p) => p.sizes))].filter((s) => s !== "One size").sort(bySize),
    colors: [...new Map(scope.flatMap((p) => p.colors).map((c) => [c.name, c])).values()].sort((a, b) => a.name.localeCompare(b.name)),
  };
  const q = Object.fromEntries(FILTER_KEYS.filter((k) => query[k]).map((k) => [k, query[k]]));
  return <Listing {...r} q={q} facets={facets} base={base} />;
}
