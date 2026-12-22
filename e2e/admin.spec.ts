import { expect, test } from "@playwright/test";
import { addProduct, adminLogin, fillCheckout } from "./helpers";
const id = Date.now().toString(36);

test("the admin is closed to visitors", async ({ page, request }) => {
  for (const p of ["/admin", "/admin/orders", "/admin/r/coupons"]) { await page.goto(p); await expect(page).toHaveURL(/\/admin\/login/); }
  expect((await request.get("/api/admin/report?type=sales")).status()).toBe(403);
  expect((await request.get("/api/admin/slip?id=x")).status()).toBe(403);
  expect((await request.get("/api/cron")).status()).toBe(401);
});

test("a new product goes live, and its old address redirects after a rename", async ({ page }) => {
  await adminLogin(page);
  await page.goto("/admin/products/new");
  await page.getByLabel("Name (English)").fill(`Velvet Robe ${id}`);
  await page.getByLabel("Price (Rs.)", { exact: true }).fill("9000");
  await page.getByLabel("Colour", { exact: true }).first().fill("Emerald");
  await page.getByLabel("Sizes, with commas").fill("M, L");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByLabel("Opening stock").first().fill("4");
  await page.getByRole("combobox", { name: "Categories" }).fill("robes");
  await page.getByRole("button", { name: /Robes$/ }).click();
  await page.getByRole("button", { name: "Add pictures" }).click();
  await page.locator('input[type="file"]').setInputFiles("public/seed/robe-burgundy.jpg");
  await expect(page.getByLabel("ALT text", { exact: true })).toBeVisible();
  await page.getByLabel("Status").selectOption("ACTIVE");
  await page.getByRole("button", { name: "Save product" }).click();
  await expect(page.getByRole("link", { name: "View on website" })).toBeVisible();
  const slug = `velvet-robe-${id}`;
  await page.goto(`/product/${slug}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Velvet Robe ${id}`);
  await page.goBack();
  await page.getByLabel("Web address").fill(`emerald-robe-${id}`);
  await page.getByRole("button", { name: "Save product" }).click();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  const r = await page.request.get(`/product/${slug}`, { maxRedirects: 0 });
  expect(r.status()).toBe(308); expect(r.headers().location).toContain(`/product/emerald-robe-${id}`);
  expect(await (await page.request.get("/sitemap.xml")).text()).toContain(`emerald-robe-${id}`);
  page.on("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/products$/);
  expect((await page.request.get(`/product/emerald-robe-${id}`)).status()).toBe(404);
});

test("an order moves from new to delivered and reaches the reports", async ({ page, browser }) => {
  const shopper = await (await browser.newContext()).newPage();
  await addProduct(shopper, "satin-sleep-mask-set");
  await shopper.goto("/checkout"); await fillCheckout(shopper);
  await shopper.getByRole("button", { name: "Place order" }).click();
  const number = await shopper.getByTestId("order-number").innerText();
  await adminLogin(page);
  await page.goto("/admin/orders");
  await page.getByRole("link", { name: number }).click();
  await page.getByRole("button", { name: "Confirm order" }).click();
  await page.getByRole("button", { name: "Mark as packed" }).click();
  await page.getByLabel("Courier").fill("Domex"); await page.getByLabel("Tracking number").fill("DX123");
  await page.getByRole("button", { name: "Mark as sent" }).click();
  await page.getByRole("button", { name: "Mark as delivered" }).click();
  await expect(page.getByText("This order is closed.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Record a refund" })).toBeVisible();
  await shopper.reload();
  await expect(shopper.getByText(/Domex.*DX123/)).toBeVisible();
  await expect(shopper.getByRole("button", { name: "Ask for a return" })).toBeVisible();
  for (const f of ["xlsx", "pdf"]) for (const t of ["sales", "products", "profit", "stock", "expenses", "customers"]) { const r = await page.request.get(`/api/admin/report?type=${t}&format=${f}`); expect(r.status(), t + f).toBe(200); expect((await r.body()).subarray(0, 4).toString("latin1")).toBe(f === "pdf" ? "%PDF" : "PK\u0003\u0004"); }
});

test("a review is checked first, then appears with the shop's reply", async ({ page, browser }) => {
  const s = await (await browser.newContext()).newPage();
  await s.goto("/product/cami-and-shorts-set");
  await s.getByRole("button", { name: "Write a review" }).click();
  await s.getByLabel("5 out of 5 stars").check({ force: true });
  await s.getByLabel("Your name").fill("Secret Name"); await s.getByLabel("Hide my name").check();
  await s.getByLabel("How does it look, feel and fit?").fill(`Lovely fabric ${id}`);
  await s.locator('input[name="photos"]').setInputFiles("public/seed/cami-noir.jpg");
  await s.getByRole("button", { name: "Send review" }).click();
  await expect(s.getByText("once we've checked it")).toBeVisible();
  await s.reload(); await expect(s.getByText(`Lovely fabric ${id}`)).toHaveCount(0);
  await adminLogin(page); await page.goto("/admin/reviews");
  const li = page.locator("main li", { hasText: `Lovely fabric ${id}` });
  await li.getByRole("button", { name: "Reply" }).click(); await li.getByLabel("Your reply").fill(`Thank you ${id}`); await li.getByRole("button", { name: "Save reply" }).click();
  await expect(li.getByText(`Thank you ${id}`).first()).toBeVisible();
  await li.getByRole("button", { name: "Approve" }).click(); await expect(li).toHaveCount(0);
  await s.reload();
  await expect(s.getByText(`Lovely fabric ${id}`)).toBeVisible(); await expect(s.getByText(`Thank you ${id}`)).toBeVisible();
  await expect(s.getByText("Secret Name")).toHaveCount(0);
  expect(await s.content()).toContain("AggregateRating"); expect(await s.content()).not.toContain("Secret Name");
  await page.goto("/admin/reviews?status=APPROVED"); page.on("dialog", (d) => d.accept());
  await page.locator("main li", { hasText: `Lovely fabric ${id}` }).getByRole("button", { name: "Delete" }).click();
});

test("content edits show on the website straight away", async ({ page }) => {
  await adminLogin(page);
  await page.goto("/admin/r/posts/new");
  await page.getByLabel("Title (English)").fill(`Ribbon notes ${id}`);
  await page.locator('[role="textbox"][aria-multiline]').first().click();
  await page.keyboard.type("Hello from the editor"); await page.getByLabel("Status").selectOption("PUBLISHED");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/r\/posts$/);
  await page.goto("/blog"); await page.getByRole("link", { name: `Ribbon notes ${id}` }).click();
  await expect(page.getByText("Hello from the editor")).toBeVisible();
  await page.goto("/admin/r/posts"); await page.getByRole("link", { name: `Ribbon notes ${id}` }).click();
  page.on("dialog", (d) => d.accept()); await page.getByRole("button", { name: "Delete" }).click(); await expect(page.getByText("Deleted")).toBeVisible();
  await page.goto("/admin/r/categories"); const sw = page.getByRole("switch", { name: "Hidden: Fragrances" });
  await sw.click(); await expect(sw).toHaveAttribute("aria-checked", "true");
  expect((await page.request.get("/category/fragrances")).status()).toBe(404);
  await sw.click(); await expect(sw).toHaveAttribute("aria-checked", "false");
  expect((await page.request.get("/category/fragrances")).status()).toBe(200);
});

test("a role only opens its own sections", async ({ page, browser }) => {
  await adminLogin(page); await page.goto("/admin/staff");
  await page.getByRole("button", { name: "Add a staff member" }).click();
  const f = page.getByRole("dialog"); await f.getByLabel("Name").fill("Stock Person"); await f.getByLabel("Email").fill(`stock-${id}@example.test`); await f.getByLabel("Password").fill("temporary-pass-1"); await f.getByLabel("Role").selectOption({ label: "Stock keeper" }); await f.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText(`stock-${id}@example.test`)).toBeVisible();
  const s = await (await browser.newContext()).newPage(); await s.goto("/admin/login");
  await s.getByLabel("Email").fill(`stock-${id}@example.test`); await s.getByLabel("Password").fill("temporary-pass-1"); await s.getByRole("button", { name: "Sign in" }).click();
  await expect(s.getByRole("heading", { name: "Hello, Stock Person" })).toBeVisible();
  await expect(s.getByRole("link", { name: "Inventory" })).toBeVisible(); await expect(s.getByRole("link", { name: "Orders" })).toHaveCount(0);
  expect((await s.goto("/admin/orders"))!.status()).toBe(404); expect((await s.request.get("/api/admin/report?type=profit")).status()).toBe(403);
  await page.locator("tr", { hasText: `stock-${id}@example.test` }).getByRole("button", { name: "Edit" }).click();
  await page.getByLabel("Turn off this account").check(); await page.getByRole("dialog").getByRole("button", { name: "Save" }).click(); await expect(page.getByText("Saved").last()).toBeVisible();
  await s.goto("/admin"); await expect(s).toHaveURL(/login/);
});
