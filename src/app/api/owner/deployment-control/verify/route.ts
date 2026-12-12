import { and, eq, gt, isNull } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { deploymentOtpChallenges } from "@/db/schema";
import { getCurrentUser, hashToken } from "@/lib/auth";
import { allowAttempt, sameOrigin } from "@/lib/security";

export const runtime = "nodejs";
const schema = z.object({ challengeId: z.uuid(), code: z.string().regex(/^\\d{6}$/) });

export async function POST(request: NextRequest) {
  if (!(await sameOrigin(request))) return NextResponse.json({ error: "Cross-origin requests are not allowed." }, { status: 403 });
  const user = await getCurrentUser();
  const ownerEmail = process.env.OWNER_EMAIL?.trim().toLowerCase();
  if (!user || !user.owner || !ownerEmail || user.email.toLowerCase() !== ownerEmail) {
    return NextResponse.json({ error: "Owner access is required." }, { status: 403 });
  }
  if (!(await allowAttempt("deployment-otp-verify:" + user.id, 10, 10 * 60 * 1000))) {
    return NextResponse.json({ error: "Too many verification attempts. Request a new code later." }, { status: 429 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter the six-digit code." }, { status: 400 });
  const db = getDb();
  const now = new Date();
  const [challenge] = await db.select().from(deploymentOtpChallenges).where(and(
    eq(deploymentOtpChallenges.id, parsed.data.challengeId),
    eq(deploymentOtpChallenges.ownerUserId, user.id),
    isNull(deploymentOtpChallenges.consumedAt),
    gt(deploymentOtpChallenges.expiresAt, now),
  )).limit(1);
  if (!challenge || challenge.attempts >= 5) return NextResponse.json({ error: "This code has expired or is no longer valid. Request a new code." }, { status: 410 });
  if (challenge.codeHash !== hashToken(parsed.data.code)) {
    await db.update(deploymentOtpChallenges).set({ attempts: challenge.attempts + 1 })
      .where(and(eq(deploymentOtpChallenges.id, challenge.id), eq(deploymentOtpChallenges.attempts, challenge.attempts), isNull(deploymentOtpChallenges.consumedAt)));
    return NextResponse.json({ error: challenge.attempts + 1 >= 5 ? "Maximum attempts reached. Request a new code." : "Incorrect code." }, { status: 400 });
  }
  const consumed = await db.update(deploymentOtpChallenges).set({ consumedAt: now, attempts: challenge.attempts + 1 })
    .where(and(eq(deploymentOtpChallenges.id, challenge.id), eq(deploymentOtpChallenges.attempts, challenge.attempts), isNull(deploymentOtpChallenges.consumedAt), gt(deploymentOtpChallenges.expiresAt, now)))
    .returning({ id: deploymentOtpChallenges.id });
  if (!consumed.length) return NextResponse.json({ error: "This code was already used or is no longer valid." }, { status: 409 });
  return NextResponse.json({ authorised: true, message: "Deployment approval verified. This approval is recorded; deployment remains a separate action." });
}
