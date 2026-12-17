import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const base = (process.env.ELEVATE_TEST_BASE_URL || "http://127.0.0.1:3000").replace(/\/$/, "");
const mailpit = (process.env.MAILPIT_API_URL || "http://127.0.0.1:8025").replace(/\/$/, "");
const api = (path) => `${base}/elevate/api/${path.replace(/^\//, "")}`;

async function request(path, options = {}) {
  return fetch(api(path), { ...options, headers: { "content-type": "application/json", ...(options.headers || {}) } });
}
async function waitForVerification(email) {
  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline) {
    const response = await fetch(`${mailpit}/api/v1/messages`);
    assert.equal(response.status, 200, "Mailpit API should be reachable");
    const data = await response.json();
    const message = data.messages?.find((item) => item.To?.some((to) => to.Address?.toLowerCase() === email.toLowerCase()));
    if (message) {
      const detail = await (await fetch(`${mailpit}/api/v1/message/${message.ID}`)).json();
      const body = [detail.Text, detail.HTML].filter(Boolean).join("\n");
      const token = body.match(/[?&]token=([A-Za-z0-9_-]{20,})/)?.[1];
      assert.ok(token, "verification email should contain the one-time token");
      return token;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  assert.fail("verification email was not received in Mailpit within 20 seconds");
}

const email = `ci-${randomUUID()}@example.test`;
const password = "CI-merchant-password-2026!";
const register = await request("auth/register/", {
  method: "POST", body: JSON.stringify({ fullName: "CI Merchant", email, password, acceptTerms: true }),
});
assert.equal(register.status, 201, "registration should create a pending merchant and send verification email");

const blockedLogin = await request("auth/login/", { method: "POST", body: JSON.stringify({ email, password }) });
assert.equal(blockedLogin.status, 403, "unverified merchant must not sign in");

const token = await waitForVerification(email);
const verify = await request("auth/verify/", { method: "POST", body: JSON.stringify({ token }) });
assert.equal(verify.status, 200, "email verification should activate account");
const reusedToken = await request("auth/verify/", { method: "POST", body: JSON.stringify({ token }) });
assert.equal(reusedToken.status, 400, "verification token must be single-use");

const login = await request("auth/login/", { method: "POST", body: JSON.stringify({ email, password }) });
assert.equal(login.status, 200, "verified merchant should sign in");
const cookie = login.headers.get("set-cookie")?.split(";")[0];
assert.ok(cookie?.includes("ekhaya_elevate_session="), "login should issue the expected session cookie");

const anonymousOnboarding = await request("businesses/", {
  method: "POST", body: JSON.stringify({ name: "CI Test Business", category: "Services", industry: "Testing" }),
});
assert.equal(anonymousOnboarding.status, 401, "business onboarding must reject anonymous requests");

const onboarding = await request("businesses/", {
  method: "POST", headers: { cookie }, body: JSON.stringify({
    name: "CI Test Business", category: "Services", industry: "Testing", description: "Isolated acceptance test",
    countryCode: "ZA", city: "Pretoria",
  }),
});
assert.equal(onboarding.status, 201, "signed-in verified merchant should create business, owner membership and trial");
const payload = await onboarding.json();
assert.ok(payload.businessId, "onboarding response should return a business id");

const logout = await request("auth/logout/", { method: "POST", headers: { cookie } });
assert.equal(logout.status, 200, "logout should complete");
const afterLogout = await request("businesses/", {
  method: "POST", headers: { cookie }, body: JSON.stringify({ name: "Should Not Create", category: "Services", industry: "Testing" }),
});
assert.equal(afterLogout.status, 401, "revoked session must not authorize onboarding");

console.log("Elevate API acceptance passed: registration → Mailpit verification → single-use token → login/session → protected onboarding → logout/revocation.");
