import { test, expect } from "@playwright/test";

const email = process.env.ELEVATE_TEST_OWNER_EMAIL;
const password = process.env.ELEVATE_TEST_OWNER_PASSWORD;

test.describe("authenticated owner acceptance", () => {
  test.skip(!email || !password, "Dedicated isolated test-owner credentials are not configured.");

  test("owner can sign in and open prospect management", async ({ page }) => {
    await page.goto("/login/");
    await page.getByLabel("Email address").fill(email!);
    await page.getByLabel("Password").fill(password!);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/dashboard\//);
    await page.goto("/owner/prospects/");
    await expect(page.getByRole("heading", { name: "Prospect Management" })).toBeVisible();
    const response = await page.evaluate(async () => {
      const result = await fetch("/elevate/api/owner/prospects/", { credentials: "same-origin" });
      return { status: result.status, body: await result.json() };
    });
    expect(response.status).toBe(200);
    expect(Array.isArray(response.body.prospects)).toBeTruthy();
  });

  test("owner can create a prospect through the authenticated API", async ({ page }) => {
    await page.goto("/login/");
    await page.getByLabel("Email address").fill(email!);
    await page.getByLabel("Password").fill(password!);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/dashboard\//);
    const created = await page.evaluate(async () => {
      const response = await fetch("/elevate/api/owner/prospects/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          name: "Acceptance test lead " + new Date().toISOString(),
          websiteUrl: "https://acceptance-" + crypto.randomUUID() + ".example",
          industry: "Software testing",
          leadSource: "automated_acceptance",
        }),
      });
      return { status: response.status, body: await response.json() };
    });
    expect(created.status).toBe(201);
    expect(created.body.prospect?.id).toBeTruthy();
    expect(created.body.prospect?.name).toContain("Acceptance test lead");
  });
});
