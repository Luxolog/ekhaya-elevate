import { randomInt } from "node:crypto";
import { and, desc, eq, isNull } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { deploymentOtpChallenges } from "@/db/schema";
import { getCurrentUser, hashToken } from "@/lib/auth";
import { sendDeploymentOtpEmail } from "@/lib/email";
import { allowAttempt, requestIp, sameOrigin } from "@/lib/security";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  if (!(await sameOrigin(request))) return NextResponse.json({ error: "Cross-origin requests are not allowed." }, { status: 403 });
  const user = await getCurrentUser();
  const ownerEmail = process.env.OWNER_EMAIL?.trim().toLowerCase();
  if (!user || !user.owner || !ownerEmail || user.email.toLowerCase() !== ownerEmail) {
    return NextResponse.json({ error: "Owner access is required." }, { status: 403 });
  }
  if (!(await allowAttempt("deployment-otp-request:" + user.id, 3, 60 * 60 * 1000))
    || !(await allowAttempt("deployment-otp-ip:" + requestIp(request), 5, 60 * 60 * 1000))) {
    return NextResponse.json({ error: "Too many OTP requests. Try again later." }, { status: 429 });
  }
  let body: { approval?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  if (body.approval !== "APPROVE") return NextResponse.json({ error: "Enter the exact approval word APPROVE." }, { status: 400 });
  try {
    const db = getDb();
    const now = new Date();
    await db.update(deploymentOtpChallenges).set({ consumedAt: now })
      .where(and(eq(deploymentOtpChallenges.ownerUserId, user.id), isNull(deploymentOtpChallenges.consumedAt)));
    const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
    const [challenge] = await db.insert(deploymentOtpChallenges).values({
      ownerUserId: user.id, codeHash: hashToken(code), expiresAt: new Date(now.getTime() + 10 * 60 * 1000),
    }).returning({ id: deploymentOtpChallenges.id });
    await sendDeploymentOtpEmail(ownerEmail, code);
    return NextResponse.json({ challengeId: challenge.id, expiresInSeconds: 600, message: "A one-time code has been sent to your approved email address." });
  } catch (error) {
    console.error("Deployment OTP request failed", error);
    return NextResponse.json({ error: "Could not send the authorisation code. Check the configured email service." }, { status: 503 });
  }
}
