import { DISTRICTS } from "@/lib/utils";
import { PERMISSIONS } from "@/lib/permissions";
import type { Field, Resource } from "./types";

// The site is English only, so only the English field is shown. (Sinhala columns stay in the database, unused.)
const both = (name: string, label: string, type: "text" | "textarea" | "html" = "text", required = false): Field[] => [
  { name: `${name}En`, label, type, required },
];
const active: Field = { name: "active", label: "Show on the website", type: "bool", default: true };
const opts = (o: Record<string, string>) => Object.entries(o).map(([value, label]) => ({ value, label }));
const window_: Field[] = [{ name: "startsAt", label: "Starts", type: "datetime", half: true, help: "Leave empty to start now." }, { name: "endsAt", label: "Ends", type: "datetime", half: true, help: "Leave empty for no end." }];
const bySort = [{ sortOrder: "asc" }];

export const HOME_TYPES = opts({ CATEGORIES: "Category pictures", NEW_ARRIVALS: "New arrivals", BEST_SELLERS: "Best sellers", FEATURED: "Featured products", ON_OFFER: "Products on offer", PROMO_BANNERS: "Promotion banners", GIFT_BUILDER: "Gift box builder", TEXT: "Text only", REVIEWS: "Customer reviews", BLOG: "Latest articles" });

/** Each entry becomes a full screen in the admin: list, search, create, edit, reorder and delete. */
export const RESOURCES: Resource[] = [
  {
    key: "categories", model: "category", label: "Categories", one: "category", permission: "catalog", tags: ["catalog"], title: "nameEn", publicPath: "/category/", sortable: true, subtree: true, orderBy: bySort, search: ["nameEn", "nameSi", "slug"], include: { parent: true, _count: { select: { products: true } } },
    intro: "Choose a parent to make a subcategory. Hiding a category also hides the ones inside it; the products stay in the shop.",
    columns: [{ name: "image", label: "", kind: "image" }, { name: "nameEn", label: "Name" }, { name: "parent.nameEn", label: "Inside" }, { name: "_count.products", label: "Products" }, { name: "hidden", label: "Hidden", kind: "bool" }],
    fields: [...both("name", "Name", "text", true), { name: "slug", label: "Web address", type: "slug", from: "nameEn", half: true }, { name: "parentId", label: "Inside category", type: "relation", source: "categories", half: true }, ...both("desc", "Description", "textarea"),
      { name: "image", label: "Picture", type: "image", half: true }, { name: "imageAlt", label: "Picture ALT text", type: "text", half: true, help: "Describe the picture for people who can't see it." }, { name: "featured", label: "Show in the home page category pictures", type: "bool", default: true, half: true }, { name: "hidden", label: "Hide from the website", type: "bool", half: true }, { name: "seo", label: "Search engines", type: "seo" }],
  },
  {
    key: "size-guides", model: "sizeGuide", label: "Size guides", one: "size guide", permission: "catalog", tags: ["catalog"], title: "name", orderBy: bySort, sortable: true, columns: [{ name: "name", label: "Name" }],
    intro: "These numbers power the size finder. Check them against your supplier's own measurements.",
    fields: [{ name: "name", label: "Name", type: "text", required: true }, { name: "rows", label: "Sizes in centimetres, smallest first", type: "rows", columns: [{ name: "size", label: "Size", type: "text" }, ...["bust", "waist", "hip"].flatMap((p) => [{ name: `${p}Min`, label: `${p[0].toUpperCase() + p.slice(1)} from`, type: "number" as const }, { name: `${p}Max`, label: "to", type: "number" as const }])] }, ...both("note", "Note", "textarea")],
  },
  {
    key: "promotions", model: "promotion", label: "Promotions", one: "promotion", permission: "marketing", tags: ["catalog"], title: "nameEn", orderBy: [{ active: "desc" }, { nameEn: "asc" }], include: { category: true },
    intro: "A promotion lowers prices automatically. If several apply to one product, the biggest one is used.",
    columns: [{ name: "nameEn", label: "Name" }, { name: "percent", label: "% off" }, { name: "category.nameEn", label: "Category" }, { name: "startsAt", label: "Starts", kind: "date" }, { name: "endsAt", label: "Ends", kind: "date" }, { name: "active", label: "On", kind: "bool" }],
    fields: [...both("name", "Name", "text", true), { name: "percent", label: "Percent off", type: "int", min: 1, max: 90, required: true, half: true }, { name: "categoryId", label: "Category", type: "relation", source: "categories", half: true, help: "Leave empty for the whole shop." }, ...window_, { ...active, label: "Promotion is on" }],
  },
  {
    key: "coupons", model: "coupon", label: "Coupons", one: "coupon", permission: "marketing", tags: ["catalog"], title: "code", orderBy: [{ createdAt: "desc" }], search: ["code", "description"],
    columns: [{ name: "code", label: "Code" }, { name: "type", label: "Type", kind: "status" }, { name: "value", label: "Value" }, { name: "usedCount", label: "Used" }, { name: "usageLimit", label: "Limit" }, { name: "endsAt", label: "Ends", kind: "date" }, { name: "active", label: "On", kind: "bool" }],
    fields: [{ name: "code", label: "Code", type: "text", required: true, half: true, help: "Capital letters and numbers." }, { name: "type", label: "Type", type: "select", options: opts({ PERCENT: "Percent off", FIXED: "Rupees off", FREE_DELIVERY: "Free delivery" }), half: true, required: true }, { name: "value", label: "Percent or rupees off", type: "int", min: 0, half: true, default: 0 }, { name: "maxDiscount", label: "Largest discount (Rs.)", type: "money", half: true }, { name: "minSubtotal", label: "Minimum order (Rs.)", type: "money", half: true, default: 0 }, { name: "categoryId", label: "Only for category", type: "relation", source: "categories", half: true }, { name: "usageLimit", label: "Total uses allowed", type: "int", min: 1, half: true }, { name: "perCustomer", label: "Uses per customer", type: "int", min: 1, half: true }, ...window_, { name: "description", label: "Private note", type: "text" }, { ...active, label: "Coupon is on" }],
  },
  {
    key: "bundles", model: "bundle", label: "Bundle offers", one: "bundle", permission: "marketing", tags: ["catalog"], title: "nameEn", orderBy: bySort, sortable: true, include: { items: true },
    intro: "When all the products are in the bag together, the discount is taken off automatically.",
    columns: [{ name: "nameEn", label: "Name" }, { name: "percent", label: "% off" }, { name: "active", label: "On", kind: "bool" }],
    fields: [...both("name", "Name", "text", true), ...both("desc", "Description"), { name: "productIds", label: "Products in the bundle", type: "relations", source: "products", required: true }, { name: "percent", label: "Percent off", type: "int", min: 1, max: 90, required: true, half: true }, active],
  },
  {
    key: "gift-options", model: "giftOption", label: "Gift boxes, wraps and cards", one: "gift option", permission: "marketing", tags: ["catalog"], title: "nameEn", orderBy: [{ kind: "asc" }, { sortOrder: "asc" }], sortable: true,
    intro: "These are the choices in the gift box builder. Which products can go inside is set on each product.",
    columns: [{ name: "image", label: "", kind: "image" }, { name: "nameEn", label: "Name" }, { name: "kind", label: "Type", kind: "status" }, { name: "price", label: "Price", kind: "money" }, { name: "active", label: "On", kind: "bool" }],
    fields: [{ name: "kind", label: "Type", type: "select", options: opts({ BOX: "Box", WRAP: "Wrap or ribbon", CARD: "Card" }), required: true, half: true }, { name: "price", label: "Price (Rs.)", type: "money", default: 0, half: true, required: true }, ...both("name", "Name", "text", true), ...both("desc", "Description"), { name: "maxItems", label: "Pieces it holds (boxes only)", type: "int", min: 1, max: 20, default: 4, half: true, required: true }, { name: "colorHex", label: "Colour shown when there is no picture", type: "color", half: true }, { name: "image", label: "Picture", type: "image" }, active],
  },
  {
    key: "gift-questions", model: "giftQuestion", label: "Gift finder", one: "question", permission: "marketing", tags: ["content"], title: "textEn", orderBy: bySort, sortable: true,
    intro: "Answers suggest products that share the same tags. An answer with a budget hides anything that costs more.",
    columns: [{ name: "textEn", label: "Question" }, { name: "active", label: "On", kind: "bool" }],
    fields: [...both("text", "Question", "text", true), { name: "options", label: "Answers", type: "rows", columns: [{ name: "labelEn", label: "Answer", type: "text" }, { name: "tags", label: "Product tags, with commas", type: "text" }, { name: "maxPrice", label: "Budget (Rs.)", type: "number" }] }, active],
  },
  {
    key: "delivery", model: "deliveryZone", label: "Delivery charges", one: "delivery zone", permission: "settings", tags: ["settings"], title: "name", orderBy: bySort, sortable: true,
    intro: "Customers can only check out to a district that is in an active zone.",
    columns: [{ name: "name", label: "Zone" }, { name: "fee", label: "Charge", kind: "money" }, { name: "freeOver", label: "Free over", kind: "money" }, { name: "etaEn", label: "Time" }, { name: "active", label: "On", kind: "bool" }],
    fields: [{ name: "name", label: "Zone name", type: "text", required: true }, { name: "districts", label: "Districts", type: "checks", options: DISTRICTS.map((d) => ({ value: d, label: d })) }, { name: "fee", label: "Charge (Rs.)", type: "money", required: true, half: true }, { name: "freeOver", label: "Free for orders over (Rs.)", type: "money", half: true }, ...both("eta", "Delivery time"), { name: "codAvailable", label: "Cash on delivery available", type: "bool", default: true, half: true }, active],
  },
  {
    key: "banners", model: "banner", label: "Banners", one: "banner", permission: "content", tags: ["content"], title: "titleEn", orderBy: [{ placement: "asc" }, { sortOrder: "asc" }], sortable: true,
    columns: [{ name: "image", label: "", kind: "image" }, { name: "titleEn", label: "Title" }, { name: "placement", label: "Place", kind: "status" }, { name: "active", label: "On", kind: "bool" }],
    fields: [{ name: "placement", label: "Place", type: "select", options: opts({ HERO: "Top of the home page", PROMO: "Promotion banner" }), required: true, half: true }, { name: "href", label: "Link", type: "text", required: true, default: "/shop", half: true, help: "For example /category/robes" }, ...both("title", "Title", "text", true), ...both("text", "Text", "textarea"), ...both("cta", "Button"), { name: "image", label: "Background picture", type: "image", required: true, half: true, help: "At least 2000 pixels wide for the top banner." }, { name: "imageAlt", label: "Picture ALT text", type: "text", half: true }, ...window_, active],
  },
  {
    key: "home", model: "homeSection", label: "Home page", one: "section", permission: "content", tags: ["content"], title: "type", orderBy: bySort, sortable: true, include: { category: true },
    intro: "The home page shows these sections in this order, under the top banner.",
    columns: [{ name: "type", label: "Section", kind: "status" }, { name: "titleEn", label: "Title" }, { name: "category.nameEn", label: "Category" }, { name: "active", label: "On", kind: "bool" }],
    fields: [{ name: "type", label: "Section", type: "select", options: HOME_TYPES, required: true, half: true }, { name: "limit", label: "How many to show", type: "int", min: 1, max: 24, default: 4, required: true, half: true }, ...both("title", "Title"), ...both("text", "Text", "textarea"), { name: "categoryId", label: "Only from category", type: "relation", source: "categories", half: true, help: "For product sections." }, active],
  },
  {
    key: "menus", model: "navItem", label: "Menus and footer", one: "menu item", permission: "content", tags: ["content"], title: "labelEn", orderBy: [{ menu: "desc" }, { sortOrder: "asc" }], sortable: true, subtree: true, include: { parent: true },
    intro: "Footer columns are items without a parent; their links are the items inside them.",
    columns: [{ name: "labelEn", label: "Label" }, { name: "menu", label: "Menu", kind: "status" }, { name: "parent.labelEn", label: "Inside" }, { name: "href", label: "Link" }, { name: "active", label: "On", kind: "bool" }],
    fields: [{ name: "menu", label: "Menu", type: "select", options: opts({ HEADER: "Top menu", FOOTER: "Footer" }), required: true, half: true }, { name: "parentId", label: "Inside", type: "relation", source: "nav", half: true }, ...both("label", "Label", "text", true), { name: "href", label: "Link", type: "text", help: "For example /shop, /pages/about or a full https:// address." }, active, { name: "highlight", label: "Make it stand out", type: "bool", default: false, help: "Top menu only: drawn as a coloured button so customers notice it." }],
  },
  {
    key: "pages", model: "page", label: "Pages", one: "page", permission: "content", tags: ["content"], title: "titleEn", orderBy: [{ titleEn: "asc" }], publicPath: "/pages/", search: ["titleEn", "slug"],
    columns: [{ name: "titleEn", label: "Title" }, { name: "slug", label: "Address" }, { name: "published", label: "Published", kind: "bool" }, { name: "updatedAt", label: "Changed", kind: "date" }],
    fields: [...both("title", "Title", "text", true), { name: "slug", label: "Web address", type: "slug", from: "titleEn" }, ...both("content", "Content", "html"), { name: "published", label: "Published", type: "bool", default: true }, { name: "seo", label: "Search engines", type: "seo" }],
  },
  {
    key: "page-seo", model: "pageSeo", label: "SEO for main pages", one: "page", permission: "content", tags: ["content"], title: "label", orderBy: [{ label: "asc" }], fixed: true,
    intro: "Products, categories, articles and pages have their own SEO settings on their own screens.",
    columns: [{ name: "label", label: "Page" }, { name: "path", label: "Address" }, { name: "updatedAt", label: "Changed", kind: "date" }], fields: [{ name: "seo", label: "Search engines", type: "seo" }],
  },
  {
    key: "posts", model: "blogPost", label: "Articles", one: "article", permission: "content", tags: ["blog"], title: "titleEn", orderBy: [{ publishAt: "desc" }], publicPath: "/blog/", search: ["titleEn", "titleSi", "slug"], include: { category: true, products: { select: { id: true } } },
    columns: [{ name: "cover", label: "", kind: "image" }, { name: "titleEn", label: "Title" }, { name: "category.nameEn", label: "Category" }, { name: "status", label: "Status", kind: "status" }, { name: "publishAt", label: "Date", kind: "date" }],
    fields: [...both("title", "Title", "text", true), { name: "slug", label: "Web address", type: "slug", from: "titleEn" }, ...both("excerpt", "Summary", "textarea"), ...both("content", "Article", "html"), { name: "cover", label: "Main picture", type: "image", half: true }, { name: "coverAlt", label: "Picture ALT text", type: "text", half: true }, { name: "categoryId", label: "Category", type: "relation", source: "blogCategories", half: true }, { name: "author", label: "Author", type: "text", default: "MIVAYRA", required: true, half: true }, { name: "tags", label: "Tags", type: "tags" }, { name: "productIds", label: "Related products", type: "relations", source: "products" },
      { name: "status", label: "Status", type: "select", options: opts({ DRAFT: "Draft", SCHEDULED: "Scheduled", PUBLISHED: "Published" }), required: true, half: true }, { name: "publishAt", label: "Publish date", type: "datetime", half: true, help: "A scheduled article goes live by itself, within about five minutes of this time." }, { name: "seo", label: "Search engines", type: "seo" }],
  },
  {
    key: "blog-categories", model: "blogCategory", label: "Article categories", one: "article category", permission: "content", tags: ["blog"], title: "nameEn", orderBy: bySort, sortable: true, columns: [{ name: "nameEn", label: "Name" }, { name: "slug", label: "Address" }],
    fields: [...both("name", "Name", "text", true), { name: "slug", label: "Web address", type: "slug", from: "nameEn" }],
  },
  {
    key: "redirects", model: "redirect", label: "Redirects", one: "redirect", permission: "content", tags: ["catalog", "content", "blog"], title: "fromPath", orderBy: [{ createdAt: "desc" }], search: ["fromPath", "toPath"],
    intro: "Added automatically when you change a web address. You can also add your own, for example from an old website.",
    columns: [{ name: "fromPath", label: "Old address" }, { name: "toPath", label: "Goes to" }, { name: "automatic", label: "Automatic", kind: "bool" }, { name: "createdAt", label: "Added", kind: "date" }],
    fields: [{ name: "fromPath", label: "Old address", type: "text", required: true, half: true, help: "Starts with /, for example /old-page" }, { name: "toPath", label: "New address", type: "text", required: true, half: true }],
  },
  {
    key: "suppliers", model: "supplier", label: "Suppliers", one: "supplier", permission: "inventory", tags: [], title: "name", orderBy: [{ name: "asc" }], search: ["name", "phone"], columns: [{ name: "name", label: "Name" }, { name: "contact", label: "Contact" }, { name: "phone", label: "Phone" }, { name: "active", label: "Active", kind: "bool" }],
    fields: [{ name: "name", label: "Name", type: "text", required: true, half: true }, { name: "contact", label: "Contact person", type: "text", half: true }, { name: "phone", label: "Phone", type: "text", half: true }, { name: "email", label: "Email", type: "text", half: true }, { name: "address", label: "Address", type: "textarea", half: true }, { name: "note", label: "Note", type: "textarea", half: true }, { ...active, label: "Active" }],
  },
  {
    key: "expenses", model: "expense", label: "Expenses", one: "expense", permission: "finance", tags: [], title: "category", orderBy: [{ date: "desc" }], search: ["category", "note"], columns: [{ name: "date", label: "Date", kind: "date" }, { name: "category", label: "Category" }, { name: "note", label: "Note" }, { name: "amount", label: "Amount", kind: "money" }],
    intro: "Don't enter stock purchases here. The cost of each piece is already counted when it sells.",
    fields: [{ name: "category", label: "Category", type: "select", options: ["Packaging", "Courier", "Advertising", "Rent and utilities", "Salaries", "Website and software", "Bank and card fees", "Photography", "Other"].map((v) => ({ value: v, label: v })), required: true, half: true }, { name: "amount", label: "Amount (Rs.)", type: "money", min: 1, required: true, half: true }, { name: "date", label: "Date", type: "date", required: true, half: true }, { name: "note", label: "Note", type: "text", half: true }],
  },
  {
    key: "roles", model: "adminRole", label: "Roles", one: "role", permission: "staff", tags: [], title: "name", orderBy: [{ createdAt: "asc" }], columns: [{ name: "name", label: "Name" }, { name: "permissions", label: "Can use" }],
    intro: "A role decides which parts of the admin a staff member can open and change.",
    fields: [{ name: "name", label: "Name", type: "text", required: true }, { name: "permissions", label: "Permissions", type: "checks", options: opts(PERMISSIONS) }],
  },
];
export const resource = (key: string) => RESOURCES.find((r) => r.key === key);
