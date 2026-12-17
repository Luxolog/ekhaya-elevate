import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { passwordResetTokens, users } from "@/db/schema";
import { createOpaqueToken, hashToken } from "@/lib/auth";
import { sendPasswordResetEmail } from "@/lib/email";
import { allowAttempt, requestIp, sameOrigin } from "@/lib/security";

export const runtime = "nodejs";
const schema = z.object({ email: z.email().max(254) });

export async function POST(request: NextRequest) {
  if (!(await sameOrigin(request))) return NextResponse.json({ error: "Cross-origin requests are not allowed." }, { status: 403 });
  try {
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    const emailNormalized = parsed.data.email.trim().toLowerCase();
    if (!(await allowAttempt("reset-ip:" + requestIp(request), 20)) || !(await allowAttempt("reset-email:" + emailNormalized, 5))) {
      return NextResponse.json({ error: "Too many password reset requests. Please try again later." }, { status: 429 });
    }
    const rows = await getDb().select({ id: users.id, email: users.email, status: users.status })
      .from(users).where(eq(users.emailNormalized, emailNormalized)).limit(1);
    const user = rows[0];
    if (user && user.status === "active") {
      const token = createOpaqueToken();
      await getDb().insert(passwordResetTokens).values({
        userId: user.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      });
      try { await sendPasswordResetEmail(user.email, token); }
      catch (mailError) {
        console.error("Password reset email delivery failed", mailError);
        return NextResponse.json({ error: "Password reset email delivery is not configured. Contact Ekhaya support." }, { status: 503 });
      }
    }
    return NextResponse.json({ message: "If an active account exists for this email, a password reset link has been sent." });
  } catch (error) {
    console.error("Password reset request failed", error);
    return NextResponse.json({ error: "Password reset is temporarily unavailable." }, { status: 500 });
  }
}
