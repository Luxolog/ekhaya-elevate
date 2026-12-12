import { test, expect, Page } from "@playwright/test";

const email = process.env.ELEVATE_TEST_OWNER_EMAIL;
const password = process.env.ELEVATE_TEST_OWNER_PASSWORD;
const appPath = "/elevate";

async function apiJson(page: Page, path: string, init?: RequestInit) {
  return page.evaluate(async ({ path, init }) => {
    const response = await fetch(`${window.location.origin}${appPath}${path}`, {
      ...init,
      credentials: "same-origin",
    });
    const contentType = response.headers.get("content-type") || "";
    const body = contentType.includes("application/json")
      ? await response.json()
      : await response.text();
    return { status: response.status, body, contentType };
  }, { path, init });
}

async function signInAsAcceptanceOwner(page: Page) {
  await page.goto("login/");
  await page.getByLabel("Email address").fill(email!);
  await page.getByLabel("Password").fill(password!);
  const loginResponsePromise = page.waitForResponse((response) =>
    response.url().includes("/elevate/api/auth/login/") &&
    response.request().method() === "POST"
  );
  await page.getByRole("button", { name: "Sign in" }).click();
  const loginResponse = await loginResponsePromise;
  const loginBody = await loginResponse.json().catch(() => ({}));
  expect(
    loginResponse.ok(),
    `Acceptance owner login failed (HTTP ${loginResponse.status()}): ${loginBody.error ?? "no error detail"}`
  ).toBeTruthy();
  await expect(page).toHaveURL(/\/elevate\/dashboard\//);
}

test.describe("authenticated owner acceptance", () => {
  test.skip(!email || !password, "Dedicated isolated test-owner credentials are not configured.");

  test("owner can sign in and open prospect management", async ({ page }) => {
    await signInAsAcceptanceOwner(page);
    await page.goto("owner/prospects/");
    await expect(page.getByRole("heading", { name: "Prospect Management" })).toBeVisible();
    const response = await apiJson(page, "/api/owner/prospects/");
    expect(response.status, `Prospect API returned non-200: ${JSON.stringify(response.body).slice(0, 500)}`).toBe(200);
    expect(response.contentType).toContain("application/json");
    expect(Array.isArray((response.body as { prospects?: unknown[] }).prospects)).toBeTruthy();
  });

  test("owner can register a tracking site but it remains pending until domain verification", async ({ page }) => {
    await signInAsAcceptanceOwner(page);
    const created = await apiJson(page, "/api/tracking/sites/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Unverified acceptance site",
        domain: "unverified-" + crypto.randomUUID() + ".example",
      }),
    });
    expect(created.status, `Tracking site creation failed: ${JSON.stringify(created.body).slice(0, 500)}`).toBe(201);
    const body = created.body as { site?: { id?: string; status?: string; publicKey?: string }; verification?: { dns?: { value?: string }; html?: { content?: string } }; installSnippet?: string };
    expect(body.site?.status).toBe("pending_verification");
    expect(body.verification?.dns?.value).toContain("ekhaya-elevate-verification=");
    expect(body.verification?.html?.content).toBeTruthy();
    expect(body.installSnippet).toBeUndefined();
  });

  test("owner can create a prospect through the authenticated API", async ({ page }) => {
    await signInAsAcceptanceOwner(page);
    const created = await apiJson(page, "/api/owner/prospects/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Acceptance test lead " + new Date().toISOString(),
        websiteUrl: "https://acceptance-" + crypto.randomUUID() + ".example",
        industry: "Software testing",
        leadSource: "automated_acceptance",
      }),
    });
    expect(created.status, `Prospect creation returned non-201: ${JSON.stringify(created.body).slice(0, 500)}`).toBe(201);
    expect(created.contentType).toContain("application/json");
    const prospect = (created.body as { prospect?: { id?: string; name?: string } }).prospect;
    expect(prospect?.id).toBeTruthy();
    expect(prospect?.name).toContain("Acceptance test lead");
  });
});
