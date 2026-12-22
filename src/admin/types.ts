import type { Permission } from "@/lib/permissions";
import type { Tag } from "@/server/data";

export type RowColumn = { name: string; label: string; type: "text" | "number"; };
export type Field = {
  name: string; label: string; help?: string; required?: boolean; half?: boolean; default?: unknown;
} & (
  | { type: "text" | "textarea" | "html" | "bool" | "date" | "datetime" | "image" | "tags" | "seo" | "color" }
  | { type: "int" | "money"; min?: number; max?: number }
  | { type: "slug"; from: string }
  | { type: "select"; options: { value: string; label: string }[] }
  | { type: "checks"; options: { value: string; label: string }[] }
  | { type: "relation" | "relations"; source: "categories" | "products" | "blogCategories" | "sizeGuides" | "nav" }
  | { type: "rows"; columns: RowColumn[] }
);
export type Resource = {
  key: string; model: string; label: string; one: string; permission: Permission; intro?: string; tags: Tag[];
  title: string; columns: { name: string; label: string; kind?: "money" | "bool" | "date" | "image" | "status" }[];
  orderBy: object | object[]; sortable?: boolean; fields: Field[]; publicPath?: string; search?: string[]; where?: object; fixed?: boolean; include?: object; subtree?: boolean;
};
