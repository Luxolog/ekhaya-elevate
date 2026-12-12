import { expect, test } from "@playwright/test";

test("public landing page renders and routes to registration", async ({ page }) => {
  // A leading slash would discard the /elevate base path when resolving against baseURL.
  await page.goto("./");
  await expect(page).toHaveTitle(/Ekhaya Elevate/i);
  await expect(page.locator("h1")).toContainText("Make your brand");
  await page.getByRole("link", { name: /Start your free 14-day trial/i }).click();
  await expect(page).toHaveURL(/\/elevate\/register\/$/);
  await expect(page.getByRole("heading", { name: /Create your merchant account/i })).toBeVisible();
});

test("registration form exposes required fields and password policy", async ({ page }) => {
  await page.goto("register/");
  await expect(page.getByRole("heading", { name: /Create your merchant account/i })).toBeVisible();
  await expect(page.getByLabel("Full name")).toBeVisible();
  await expect(page.getByLabel("Email address")).toBeVisible();
  await expect(page.getByLabel("Password")).toHaveAttribute("minlength", "12");
  await expect(page.getByRole("checkbox", { name: /accept the Ekhaya Elevate terms/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /Create merchant account/i })).toBeDisabled();
});

test("sign-in page renders accessible credentials form", async ({ page }) => {
  await page.goto("login/");
  await expect(page.getByRole("heading", { name: /Sign in to your workspace/i })).toBeVisible();
  await expect(page.getByLabel("Email address")).toBeVisible();
  await expect(page.getByLabel("Password")).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
});
