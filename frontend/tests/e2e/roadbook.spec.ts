import { test, expect } from "@playwright/test";

test("public privacy and calculators routes render cleanly", async ({ page }) => {
  await page.goto("/privacy");
  await expect(page.getByText("Roadbook Privacy & Data Protection")).toBeVisible();

  await page.goto("/calculators");
  await expect(page.getByText("Rate Per Mile, Deadhead & Profit Calculator")).toBeVisible();
});

test("login and signup pages render with privacy & calculator links", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Privacy" })).toBeVisible();

  await page.goto("/signup");
  await expect(page.getByRole("heading", { name: "Create account" })).toBeVisible();
});
