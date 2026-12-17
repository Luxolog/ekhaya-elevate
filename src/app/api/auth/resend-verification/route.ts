import { NextRequest, NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { emailVerificationTokens, users } from "@/db/schema";
import { createOpaqueToken, hashToken } from "@/lib/auth";
import { sendVerificationEmail } from "@/lib/email";
import { allowAttempt, requestIp, sameOrigin } from "@/lib/security";

export const runtime = "nodejs";
const schema = z.object({ email: z.email().max(254) });

export async function POST(request: NextRequest) {
  if (!(await sameOrigin(request))) return NextResponse.json({ error: "Cross-origin requests are not allowed." }, { status: 403 });
  try {
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    const email = parsed.data.email.trim();
    const normalized = email.toLowerCase();
    if (!(await allowAttempt("verify-resend-ip:" + requestIp(request), 15))
      || !(await allowAttempt("verify-resend-email:" + normalized, 4))) {
      return NextResponse.json({ error: "Too many verification requests. Please try again later." }, { status: 429 });
    }
    const rows = await getDb().select({ id: users.id, email: users.email, status: users.status, verifiedAt: users.emailVerifiedAt })
      .from(users).where(eq(users.emailNormalized, normalized)).limit(1);
    const user = rows[0];
    if (user && user.status === "pending_verification" && !user.verifiedAt) {
      const now = new Date();
      await getDb().update(emailVerificationTokens).set({ consumedAt: now })
        .where(and(eq(emailVerificationTokens.userId, user.id), isNull(emailVerificationTokens.consumedAt)));
      const token = createOpaqueToken();
      await getDb().insert(emailVerificationTokens).values({
        userId: user.id, tokenHash: hashToken(token), expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
      });
      await sendVerificationEmail(user.email, token);
    }
    return NextResponse.json({ message: "If the account needs verification, a new verification link has been sent." });
  } catch (error) {
    console.error("Verification resend failed", error);
    return NextResponse.json({ error: "Verification email delivery is unavailable. Please contact Ekhaya support." }, { status: 503 });
  }
}
