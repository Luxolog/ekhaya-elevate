import { createHash, timingSafeEqual } from "node:crypto";
import { lookup, resolveTxt } from "node:dns/promises";
import { isIP } from "node:net";
import { request as httpsRequest } from "node:https";
import { and, desc, eq, isNull } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { businessMemberships, trackingSites, trackingSiteVerifications } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { allowAttempt, sameOrigin } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isPublicIp(address: string) {
  const version = isIP(address);
  if (version === 4) {
    const parts = address.split(".").map(Number);
    const [a,b] = parts;
    return !(a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) ||
      (a === 192 && b === 0) || (a === 198 && (b === 18 || b === 19)));
  }
  if (version === 6) {
    const value = address.toLowerCase();
    if (value.startsWith("::ffff:")) {
      const mapped = value.slice(7);
      return isIP(mapped) === 4 && isPublicIp(mapped);
    }
    return !(value === "::" || value === "::1" || value.startsWith("fc") ||
      value.startsWith("fd") || value.startsWith("fe8") || value.startsWith("fe9") ||
      value.startsWith("fea") || value.startsWith("feb") || value.startsWith("ff"));
  }
  return false;
}

async function resolvePublicAddress(host: string) {
  const addresses = await lookup(host, { all: true, verbatim: true });
  if (!addresses.length || addresses.some((entry) => !isPublicIp(entry.address))) {
    throw new Error("Domain resolves to a private or reserved network address.");
  }
  return addresses[0];
}

async function verifyHtmlFile(domain: string, token: string) {
  const address = await resolvePublicAddress(domain);
  return new Promise<boolean>((resolve, reject) => {
    const req = httpsRequest({
      hostname: domain,
      servername: domain,
      port: 443,
      method: "GET",
      path: "/.well-known/ekhaya-elevate-verification.txt",
      timeout: 6000,
      maxHeaderSize: 8192,
      lookup: ((_hostname: string, _options: unknown, callback: (error: NodeJS.ErrnoException | null, address: string, family: number) => void) =>
        callback(null, address.address, address.family)) as never,
    }, (response) => {
      if (response.statusCode !== 200) {
        response.resume();
        resolve(false);
        return;
      }
      let body = "";
      response.setEncoding("utf8");
      response.on("data", (chunk: string) => {
        body += chunk;
        if (body.length > 2048) req.destroy(new Error("Verification file is too large."));
      });
      response.on("end", () => resolve(body.trim() === token));
    });
    req.on("timeout", () => req.destroy(new Error("Verification request timed out.")));
    req.on("error", reject);
    req.end();
  });
}

const bodySchema = z.object({ method: z.enum(["dns_txt", "html_file"]), token: z.string().min(32).max(128) });

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
  if (!(await sameOrigin(request))) return NextResponse.json({ error: "Cross-origin requests are not allowed." }, { status: 403 });
  if (!(await allowAttempt(`tracking-domain-verify:${user.id}`, 10, 60 * 60 * 1000))) {
    return NextResponse.json({ error: "Too many verification attempts. Try again later." }, { status: 429 });
  }

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: "Tracking site not found." }, { status: 404 });
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose DNS TXT or HTML file verification." }, { status: 400 });

  const db = getDb();
  const [site] = await db.select({
    id: trackingSites.id, domain: trackingSites.domain, status: trackingSites.status,
    ownerUserId: trackingSites.ownerUserId, businessId: trackingSites.businessId,
  }).from(trackingSites).where(eq(trackingSites.id, id)).limit(1);
  if (!site) return NextResponse.json({ error: "Tracking site not found." }, { status: 404 });

  let authorised = site.ownerUserId === user.id || user.owner === true;
  if (!authorised && site.businessId) {
    const membership = await db.select({ id: businessMemberships.id }).from(businessMemberships)
      .where(and(eq(businessMemberships.businessId, site.businessId), eq(businessMemberships.userId, user.id))).limit(1);
    authorised = membership.length > 0;
  }
  if (!authorised) return NextResponse.json({ error: "Tracking site not found." }, { status: 404 });
  if (site.status === "paused") return NextResponse.json({ error: "Resume is unavailable until the site is verified and authorised." }, { status: 409 });

  const [verification] = await db.select().from(trackingSiteVerifications)
    .where(and(eq(trackingSiteVerifications.siteId, id), isNull(trackingSiteVerifications.verifiedAt)))
    .orderBy(desc(trackingSiteVerifications.createdAt)).limit(1);
  if (!verification) return NextResponse.json({ error: "No active verification challenge. Regenerate the verification instructions." }, { status: 404 });

  const now = new Date();
  if (verification.expiresAt <= now) {
    await db.update(trackingSites).set({ status: "verification_expired", updatedAt: now }).where(eq(trackingSites.id, id));
    return NextResponse.json({ error: "Verification token has expired. Generate a new challenge." }, { status: 410 });
  }
  if (verification.attempts >= 10) {
    await db.update(trackingSites).set({ status: "verification_failed", updatedAt: now }).where(eq(trackingSites.id, id));
    return NextResponse.json({ error: "Verification attempt limit reached. Generate a new challenge." }, { status: 429 });
  }

  const token = parsed.data.token;
  const submittedHash = createHash("sha256").update(token).digest();
  const storedHash = Buffer.from(verification.tokenHash, "hex");
  const challengeMatches = storedHash.length === submittedHash.length && timingSafeEqual(storedHash, submittedHash);
  if (!challengeMatches) return NextResponse.json({ error: "Verification challenge token is invalid." }, { status: 403 });
  let verified = false;
  try {
    if (parsed.data.method === "dns_txt") {
      const records = await resolveTxt(`_ekhaya-elevate-verification.${site.domain}`);
      const expected = `ekhaya-elevate-verification=${token}`;
      verified = records.some((record) => record.join("") === expected);
    } else {
      verified = await verifyHtmlFile(site.domain, token);
    }
  } catch {
    verified = false;
  }
  const attempts = verification.attempts + 1;
  await db.update(trackingSiteVerifications).set({ attempts, lastAttemptAt: now }).where(eq(trackingSiteVerifications.id, verification.id));
  if (!verified) {
    if (attempts >= 10) await db.update(trackingSites).set({ status: "verification_failed", updatedAt: now }).where(eq(trackingSites.id, id));
    return NextResponse.json({ error: "The verification proof was not found. Check the DNS TXT record or HTTPS verification file and try again.", attemptsRemaining: Math.max(0, 10 - attempts) }, { status: 422 });
  }

  await db.update(trackingSiteVerifications).set({ method: parsed.data.method, verifiedAt: now, lastAttemptAt: now }).where(eq(trackingSiteVerifications.id, verification.id));
  await db.update(trackingSites).set({ status: "active", updatedAt: now }).where(eq(trackingSites.id, id));
  return NextResponse.json({ verified: true, status: "active", method: parsed.data.method });
}

function verificationTokenUnavailable(): string {
  // Only the token hash is persisted. The raw token is supplied at challenge
  // creation and must be retained by the authorised user for the proof step.
  return "";
}
