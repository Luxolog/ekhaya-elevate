import { NextRequest, NextResponse } from "next/server";
import { and, eq, gt, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { emailVerificationTokens, users } from "@/db/schema";
import { hashToken } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    if (typeof body.token !== "string" || body.token.length < 20) {
      return NextResponse.json({ error: "The verification link is invalid or expired." }, { status: 400 });
    }
    const now = new Date();
    const consumed = await getDb().update(emailVerificationTokens)
      .set({ consumedAt: now })
      .where(and(
        eq(emailVerificationTokens.tokenHash, hashToken(body.token)),
        gt(emailVerificationTokens.expiresAt, now),
        isNull(emailVerificationTokens.consumedAt),
      ))
      .returning({ userId: emailVerificationTokens.userId });
    const userId = consumed[0]?.userId;
    if (!userId) return NextResponse.json({ error: "The verification link is invalid, expired or already used." }, { status: 400 });
    await getDb().update(users).set({ emailVerifiedAt: now, status: "active", updatedAt: now }).where(eq(users.id, userId));
    return NextResponse.json({ message: "Email verified. You can now sign in." });
  } catch (error) {
    console.error("Email verification failed", error);
    return NextResponse.json({ error: "Email verification is temporarily unavailable." }, { status: 500 });
  }
}
