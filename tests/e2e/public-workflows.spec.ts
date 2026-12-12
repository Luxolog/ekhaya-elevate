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

test("registration can resend verification after SMTP delivery failure", async ({ page }) => {
  await page.route("**/elevate/api/auth/register/", async (route) => {
    await route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({ error: "Your account was created but the verification email could not be sent. Email delivery needs configuration before you can continue." }),
    });
  });
  await page.route("**/elevate/api/auth/resend-verification/", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ message: "If the account needs verification, a new verification link has been sent." }),
    });
  });

  await page.goto("register/");
  await page.getByLabel("Full name").fill("Ekhaya Test Owner");
  await page.getByLabel("Email address").fill("hello@ekhayatech.co.za");
  await page.getByLabel("Password").fill("A-Strong-Test-Password-2026!");
  await page.getByRole("checkbox", { name: /accept the Ekhaya Elevate terms/i }).check();
  await page.getByRole("button", { name: /Create merchant account/i }).click();

  await expect(page.getByText(/Your account has been created, but email delivery failed/i)).toBeVisible();
  await page.getByRole("button", { name: /Resend verification email/i }).click();
  await expect(page.getByText(/a new verification link has been sent/i)).toBeVisible();
});

test("website tracking script is served with an explicit consent gate", async ({ request }) => {
  const response = await request.get("http://127.0.0.1:3000/elevate/track.js");
  expect(response.ok()).toBeTruthy();
  expect(response.headers()["content-type"]).toContain("application/javascript");
  const source = await response.text();
  expect(source).toContain("EkhayaAnalyticsConsent");
  expect(source).toContain('localStorage.getItem(consentKey) !== "granted"');
  expect(source).toContain('credentials: "omit"');
});

test("prospect report history and conversion APIs deny unauthenticated access", async ({ request }) => {
  const prospectId = "00000000-0000-4000-8000-000000000001";
  const reports = await request.get(`http://127.0.0.1:3000/elevate/api/owner/prospects/${prospectId}/reports`);
  expect(reports.status()).toBe(404);
  const createReport = await request.post(`http://127.0.0.1:3000/elevate/api/owner/prospects/${prospectId}/reports`, { data: {} });
  expect(createReport.status()).toBe(404);
  const convert = await request.post(`http://127.0.0.1:3000/elevate/api/owner/prospects/${prospectId}/convert`, { data: { confirm: true } });
  expect(convert.status()).toBe(404);
});

test("owner prospect workspace is not exposed to signed-out visitors", async ({ page }) => {
  await page.goto("owner/prospects/");
  await expect(page).toHaveURL(/\/elevate\/login\//);
});

test("tracking-site status changes are not available to signed-out visitors", async ({ request }) => {
  const response = await request.patch("http://127.0.0.1:3000/elevate/api/tracking/sites/00000000-0000-4000-8000-000000000001/", {
    data: { status: "paused" },
  });
  expect(response.status()).toBe(401);
});
