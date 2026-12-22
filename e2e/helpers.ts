import { expect, type Page } from "@playwright/test";
export const phone = "077" + String(Date.now()).slice(-7);
export async function addProduct(page: Page, slug: string, size?: string) {
  await page.goto(`/product/${slug}`);
  if (size) await page.locator(`input[name="size"][value="${size}"]`).check({ force: true });
  await page.getByRole("button", { name: "Add to bag" }).click();
  await expect(page.getByText("Added to your bag")).toBeVisible();
}
export async function fillCheckout(page: Page) {
  await page.getByLabel("Full name").fill("Nimali Perera");
  await page.getByLabel("Mobile number").fill(phone);
  await page.getByLabel("House number and street").fill("12 Temple Road");
  await page.getByLabel("City or town").fill("Kandy");
  await page.getByLabel("District", { exact: true }).selectOption("Kandy");
  await expect(page.getByText("Arrives in 2–4 working days")).toBeVisible();
}
export async function adminLogin(page: Page) {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(process.env.SEED_ADMIN_EMAIL!);
  await page.getByLabel("Password").fill(process.env.SEED_ADMIN_PASSWORD!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
}
