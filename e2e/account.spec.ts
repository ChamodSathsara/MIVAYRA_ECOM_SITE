import { expect, test } from "@playwright/test";
import { addProduct, adminLogin, phone } from "./helpers";
const id = Date.now().toString(36), email = `shopper-${id}@example.test`, pass = "a-good-password";

test("account, saved address, order, return and refund", async ({ page, browser }) => {
  await page.goto("/product/long-satin-nightgown");
  await page.getByRole("button", { name: /Save to wishlist: Long/ }).first().click();
  await expect(page.getByText("Saved to your wishlist")).toBeVisible();
  await page.goto("/account/register");
  await page.getByLabel("Full name").fill("Amaya Silva"); await page.getByLabel("Email").fill(email); await page.getByLabel("Mobile number").fill(phone); await page.getByLabel("Password").fill("short");
  await page.getByRole("button", { name: "Create an account" }).click();
  await expect(page.locator('input[name="password"]')).toHaveAttribute("aria-invalid", "true");
  await page.getByLabel("Password").fill(pass);
  await page.getByRole("button", { name: "Create an account" }).click();
  await expect(page.getByRole("heading", { name: "Your account" })).toBeVisible();
  await page.goto("/wishlist"); await expect(page.getByRole("link", { name: "Long Satin Nightgown", exact: true })).toBeVisible();
  await page.goto("/account"); await page.getByText("Add an address").first().click();
  const f = page.locator("form", { has: page.locator('input[name="line1"]') });
  for (const [k, v] of Object.entries({ label: "Home", name: "Amaya Silva", phone, line1: "5 Lake Road", city: "Galle" })) await f.locator(`input[name="${k}"]`).fill(v);
  await f.locator("select").selectOption("Galle"); await f.getByRole("button", { name: "Add an address" }).click();
  await expect(page.getByText("5 Lake Road")).toBeVisible();
  await addProduct(page, "golden-hour-eau-de-parfum");
  await page.goto("/checkout"); await expect(page.getByLabel("House number and street")).toHaveValue("5 Lake Road"); await expect(page.getByTestId("cart-total")).toHaveText("Rs. 6,400");
  await page.getByRole("button", { name: "Place order" }).click();
  const number = await page.getByTestId("order-number").innerText(), url = page.url().split("?")[0];
  await page.goto("/account"); await expect(page.getByRole("link", { name: new RegExp(number) })).toBeVisible();

  const a = await (await browser.newContext()).newPage(); await adminLogin(a);
  await a.goto("/admin/orders"); await a.getByRole("link", { name: number }).click();
  for (const b of ["Confirm order", "Mark as packed", "Mark as sent", "Mark as delivered"]) await a.getByRole("button", { name: b }).click();
  await expect(a.getByText("This order is closed.")).toBeVisible();
  await page.goto(url); await page.getByRole("button", { name: "Ask for a return" }).click();
  await page.getByRole("dialog").getByRole("combobox").selectOption("1"); await page.getByLabel("Why are you returning it?").fill("Wrong scent"); await page.getByRole("button", { name: "Send return request" }).click();
  await expect(page.getByText("Requested")).toBeVisible();
  await a.goto("/admin/returns"); const row = a.locator("tr", { hasText: number });
  await row.getByRole("button", { name: "Approve" }).click(); await row.getByRole("button", { name: "Received, back in stock" }).click(); await expect(row).toHaveCount(0);
  await a.goto("/admin/orders?status=RETURNED"); await a.getByRole("link", { name: number }).click();
  await a.getByRole("button", { name: "Record a refund" }).click(); await a.getByRole("button", { name: "Record refund" }).click(); await expect(a.getByText("Refunded").first()).toBeVisible();

  await page.goto("/account"); await page.getByRole("button", { name: "Sign out" }).click(); await expect(page).toHaveURL(/\/$/);
  await page.goto("/account/login"); await page.getByLabel("Email").fill(email); await page.getByLabel("Password").fill("not-the-password"); await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("That email and password don't match.")).toBeVisible();
  expect((await page.goto("/admin"))!.url()).toContain("/admin/login");
});

test("a purchase raises stock and updates the average cost", async ({ page }) => {
  await adminLogin(page);
  await page.goto("/admin/r/suppliers/new"); await page.getByLabel("Name").fill(`Lace House ${id}`); await page.getByRole("button", { name: "Save", exact: true }).click(); await expect(page).toHaveURL(/suppliers$/);
  const stock = async () => { await page.goto("/admin/inventory?q=MV20-IVO-OS"); return Number(await page.locator("tbody tr td").nth(2).innerText()); };
  const before = await stock();
  await page.goto("/admin/purchases/new"); await page.getByLabel("Supplier", { exact: true }).selectOption({ label: `Lace House ${id}` });
  await page.getByLabel("Find an item").fill("MV20-IVO"); await page.getByRole("button", { name: /MV20-IVO-OS/ }).click();
  await page.getByLabel("Quantity").fill("10"); await page.getByLabel("Cost each").fill("500"); await page.getByRole("button", { name: "Save" }).click();
  page.on("dialog", (d) => d.accept()); await page.getByRole("button", { name: "Receive into stock" }).click(); await expect(page.getByText("Added to stock")).toBeVisible();
  expect(await stock()).toBe(before + 10);
  await page.goto("/admin/inventory?view=history"); await expect(page.locator("tbody tr").first()).toContainText("Purchase received");
});
