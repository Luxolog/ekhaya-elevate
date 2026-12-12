import { createHash } from "node:crypto";
import { neon } from "@neondatabase/serverless";
import { hash } from "bcryptjs";

const databaseUrl = process.env.ELEVATE_TEST_DATABASE_URL;
const email = process.env.ELEVATE_TEST_OWNER_EMAIL?.trim().toLowerCase();
const password = process.env.ELEVATE_TEST_OWNER_PASSWORD;
if (!databaseUrl || !email || !password) {
  throw new Error("Set ELEVATE_TEST_DATABASE_URL, ELEVATE_TEST_OWNER_EMAIL and ELEVATE_TEST_OWNER_PASSWORD.");
}
if (password.length < 16) throw new Error("The test-owner password must be at least 16 characters.");
const sql = neon(databaseUrl);
const passwordHash = await hash(password, 12);
await sql`
  INSERT INTO users (full_name, email, email_normalized, password_hash, email_verified_at, status, is_owner)
  VALUES ('Ekhaya Elevate Acceptance Owner', ${email}, ${email}, ${passwordHash}, now(), 'active', true)
  ON CONFLICT (email_normalized) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    password_hash = EXCLUDED.password_hash,
    email_verified_at = COALESCE(users.email_verified_at, now()),
    status = 'active',
    is_owner = true,
    updated_at = now()
`;
const [owner] = await sql`SELECT id FROM users WHERE email_normalized = ${email}`;
for (const key of [
  "login-email:" + email,
  "website-audit:" + owner.id,
  "deployment-otp-request:" + owner.id,
  "deployment-otp-verify:" + owner.id,
]) {
  const keyHash = createHash("sha256").update(key).digest("hex");
  await sql`DELETE FROM auth_rate_limits WHERE key_hash = ${keyHash}`;
}
console.log("Isolated acceptance owner and rate limits are ready.");

const loginEmailKeyHash = createHash("sha256").update("login-email:" + email).digest("hex");
await sql`DELETE FROM auth_rate_limits WHERE key_hash = ${loginEmailKeyHash}`;
