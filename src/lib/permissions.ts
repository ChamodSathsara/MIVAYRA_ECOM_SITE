export const PERMISSIONS = {
  dashboard: "See the dashboard and reports",
  catalog: "Products, categories, size guides and media",
  inventory: "Stock, suppliers and purchasing",
  orders: "Orders, deliveries and returns",
  payments: "Confirm payments and give refunds",
  customers: "Customer records",
  reviews: "Moderate and reply to reviews",
  marketing: "Promotions, coupons, bundles and gift boxes",
  content: "Banners, home page, menus, pages, blog and SEO",
  finance: "Expenses and profit",
  settings: "Store settings, payments, delivery and wording",
  staff: "Staff accounts, roles and the audit log",
} as const;
export type Permission = keyof typeof PERMISSIONS;
