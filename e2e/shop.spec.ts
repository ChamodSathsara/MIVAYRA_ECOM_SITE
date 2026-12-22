import { expect, test } from "@playwright/test";
import { addProduct, fillCheckout, phone } from "./helpers";

test("guest buys with a coupon, then finds the order again", async ({ page }) => {
  await addProduct(page, "piped-satin-pyjama-set", "M");
  await page.goto("/cart");
  await expect(page.getByTestId("cart-total")).toHaveText("Rs. 6,850");
  await page.getByLabel("Coupon code").fill("welcome10");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByTestId("cart-total")).toHaveText("Rs. 6,165");
  await page.getByRole("link", { name: "Go to checkout" }).click();
  await page.getByRole("button", { name: "Place order" }).click();
  await expect(page.getByText("Please check the highlighted fields.")).toBeVisible();
  await fillCheckout(page);
  await expect(page.getByTestId("cart-total")).toHaveText("Rs. 6,615");
  await page.getByRole("button", { name: "Place order" }).click();
  await expect(page.getByRole("heading", { name: "Thank you, Nimali." })).toBeVisible();
  const number = await page.getByTestId("order-number").innerText();
  await page.goto("/track-order");
  await page.getByLabel("Order number").fill(number);
  await page.getByLabel("Mobile number").fill(phone);
  await page.getByRole("button", { name: "Find my order" }).click();
  await expect(page.getByRole("heading", { name: `Order number ${number}` })).toBeVisible();
  await page.goto("/cart");
  await expect(page.getByText("Your bag is empty.")).toBeVisible();
});

test("a size must be chosen, and the size finder can choose it", async ({ page }) => {
  await page.goto("/product/burgundy-satin-nightdress");
  await page.getByRole("button", { name: "Add to bag" }).click();
  await expect(page.locator("fieldset").getByText("Choose a size")).toBeVisible();
  await page.getByRole("button", { name: "Find my size" }).click();
  await page.getByLabel("Bust").fill("88"); await page.getByLabel("Waist").fill("70"); await page.getByLabel("Hips").fill("94");
  await page.getByRole("button", { name: "Recommend my size" }).click();
  await expect(page.getByText("We recommend M")).toBeVisible();
  await page.getByRole("button", { name: "Select M" }).click();
  await expect(page.locator('input[name="size"][value="M"]')).toBeChecked();
});

test("gift box builder prices live and reaches the bag", async ({ page }) => {
  await page.goto("/gift-box");
  await expect(page.getByTestId("gift-total")).toHaveText("Rs. 800");
  await page.getByRole("button", { name: /Classic box/ }).click();
  await expect(page.getByTestId("gift-total")).toHaveText("Rs. 1,100");
  await page.getByLabel("Search pieces").fill("sleep mask");
  await page.getByRole("button", { name: /Add to box: Satin Sleep Mask/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Add to box" }).click();
  await expect(page.getByTestId("gift-total")).toHaveText("Rs. 3,050");
  await page.getByLabel("Message for the card").fill("Happy birthday, my love");
  await page.getByRole("button", { name: "Add gift box to bag" }).click();
  await expect(page).toHaveURL(/\/cart$/);
  await expect(page.getByText("“Happy birthday, my love”")).toBeVisible();
  await expect(page.getByTestId("cart-total")).toHaveText("Rs. 3,050");
});

test("gift finder suggests pieces within budget", async ({ page }) => {
  await page.goto("/gift-finder");
  await page.getByRole("button", { name: "Wedding or honeymoon" }).click();
  await page.getByRole("button", { name: "Soft and romantic" }).click();
  await page.getByRole("button", { name: "Up to Rs. 3,000" }).click();
  await expect(page.getByRole("heading", { name: "We think these will be loved" })).toBeVisible();
  await expect(page.locator("main article")).toHaveCount(1);
  await expect(page.getByRole("link", { name: "Lace Bridal Garter" })).toBeVisible();
});

test("filters, sorting and wishlist", async ({ page, isMobile }) => {
  await page.goto("/shop");
  if (isMobile) await page.getByRole("button", { name: /Filters/ }).click();
  const box = isMobile ? page.getByRole("dialog") : page.locator("aside");
  await box.locator('input[name="size"][value="4XL"]').check({ force: true });
  if (isMobile) await box.getByRole("button", { name: "Show results" }).click();
  await expect(page).toHaveURL(/size=4XL/);
  await expect(page.locator("main article")).toHaveCount(3);
  await page.getByLabel("Sort by").selectOption("price-asc");
  await expect(page).toHaveURL(/sort=price-asc/);
  await expect(page.locator("main article h3").first()).toHaveText("Curve Satin Nightdress");
  await page.locator("main article").first().getByRole("button", { name: /Save to wishlist/ }).click();
  await expect(page.getByText("Saved to your wishlist")).toBeVisible();
  await page.goto("/wishlist");
  await expect(page.getByRole("link", { name: "Curve Satin Nightdress", exact: true })).toBeVisible();
});

test("Sinhala pages are translated and linked to their English version", async ({ page }) => {
  await page.goto("/si/product/burgundy-satin-nightdress");
  await expect(page.locator("html")).toHaveAttribute("lang", "si");
  await expect(page.getByRole("button", { name: "බෑගයට එක් කරන්න" })).toBeVisible();
  await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute("href", /[^i]\/product\/burgundy-satin-nightdress$/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/si\/product\/burgundy-satin-nightdress$/);
});

test("search engines see the right signals", async ({ page, request }) => {
  await page.goto("/product/burgundy-satin-nightdress");
  const ld = (await page.locator('script[type="application/ld+json"]').allInnerTexts()).map((t) => JSON.parse(t));
  expect(ld.map((x) => x["@type"]).sort()).toEqual(["BreadcrumbList", "OnlineStore", "Product"]);
  expect(ld.find((x) => x["@type"] === "Product").offers).toMatchObject({ price: 4850, priceCurrency: "LKR" });
  for (const p of ["/shop?size=M", "/cart", "/wishlist", "/track-order", "/account/login", "/admin/login"]) { await page.goto(p); await expect(page.locator('meta[name="robots"]').first(), p).toHaveAttribute("content", /noindex/); }
  await page.goto("/shop"); await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /^index/);
  const map = await (await request.get("/sitemap.xml")).text();
  expect(map).toContain("/product/burgundy-satin-nightdress"); expect(map).toContain('hreflang="si"'); expect(map).not.toMatch(/\/(cart|admin|checkout|account)/);
  expect((await request.get("/no-such-page")).status()).toBe(404);
});

test("no page scrolls sideways", async ({ page }) => {
  for (const p of ["/", "/si", "/shop", "/category/robes", "/product/wedding-night-satin-robe", "/gift-box", "/gift-finder", "/size-guide", "/blog", "/blog/caring-for-satin-and-lace", "/pages/delivery", "/cart", "/account/login"]) { await page.goto(p); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), p).toBeLessThanOrEqual(0); }
});
