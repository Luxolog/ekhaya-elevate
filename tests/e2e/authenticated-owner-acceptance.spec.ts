import { test, expect, Page } from "@playwright/test";

const email = process.env.ELEVATE_TEST_OWNER_EMAIL;
const password = process.env.ELEVATE_TEST_OWNER_PASSWORD;
const appPath = "/elevate";

async function apiJson(page: Page, path: string, init?: RequestInit) {
  return page.evaluate(async ({ path, init }) => {
    const response = await fetch(`${window.location.origin}/elevate${path}`, {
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
  test("owner can audit a public website, attach it to a prospect, manage follow-up and save a report", async ({ page }) => {
    await signInAsAcceptanceOwner(page);

    const auditResponse = await apiJson(page, "/api/owner/website-audits/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        websiteUrl: "https://example.com/",
        prospectName: "Acceptance public website",
      }),
    });
    expect(auditResponse.status, `Website audit returned non-201: ${JSON.stringify(auditResponse.body).slice(0, 500)}`).toBe(201);
    const audit = (auditResponse.body as { audit?: { id?: string; score?: number; httpStatus?: number } }).audit;
    expect(audit?.id).toBeTruthy();
    expect(typeof audit?.score).toBe("number");

    const prospectResponse = await apiJson(page, "/api/owner/prospects/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Acceptance audited prospect " + new Date().toISOString(),
        websiteUrl: "https://example.com/",
        industry: "Technology",
        leadSource: "authenticated_acceptance",
        auditId: audit!.id,
      }),
    });
    expect(prospectResponse.status).toBe(201);
    const prospect = (prospectResponse.body as { prospect?: { id?: string; normalizedDomain?: string } }).prospect;
    expect(prospect?.id).toBeTruthy();
    expect(prospect?.normalizedDomain).toBe("example.com");

    const prospectPath = `/api/owner/prospects/${prospect!.id}/`;
    const details = await apiJson(page, prospectPath);
    expect(details.status).toBe(200);
    expect((details.body as { audits?: unknown[] }).audits).toHaveLength(1);

    const followUp = await apiJson(page, prospectPath + "activities/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        activityType: "follow_up",
        title: "Acceptance follow-up",
        body: "Confirm interest in website improvements.",
        dueAt: new Date(Date.now() + 86400000).toISOString(),
      }),
    });
    expect(followUp.status).toBe(201);

    const service = await apiJson(page, prospectPath + "services/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        serviceName: "Website optimisation",
        description: "Improve website performance and search visibility.",
        proposedPrice: "2500.00",
      }),
    });
    expect(service.status).toBe(201);

    const report = await apiJson(page, prospectPath + "reports/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Acceptance website opportunity report" }),
    });
    expect(report.status).toBe(201);
    const reportRecord = (report.body as { report?: { id?: string; version?: number; auditId?: string } }).report;
    expect(reportRecord?.id).toBeTruthy();
    expect(reportRecord?.version).toBe(1);
    expect(reportRecord?.auditId).toBe(audit!.id);

    const reportHistory = await apiJson(page, prospectPath + "reports/");
    expect(reportHistory.status).toBe(200);
    expect((reportHistory.body as { reports?: Array<{ id: string }> }).reports?.some(item => item.id === reportRecord!.id)).toBeTruthy();

    const updated = await apiJson(page, prospectPath, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stage: "audit_completed" }),
    });
    expect(updated.status).toBe(200);
    expect((updated.body as { prospect?: { stage?: string } }).prospect?.stage).toBe("audit_completed");

    const finalDetails = await apiJson(page, prospectPath);
    expect(finalDetails.status).toBe(200);
    expect((finalDetails.body as { services?: unknown[] }).services?.length).toBeGreaterThan(0);
    expect((finalDetails.body as { activities?: unknown[] }).activities?.length).toBeGreaterThan(1);
  });

});
