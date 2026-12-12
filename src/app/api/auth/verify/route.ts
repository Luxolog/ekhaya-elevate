import { NextRequest, NextResponse } from "next/server";
import { and, eq, gt, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { emailVerificationTokens, users } from "@/db/schema";
import { hashToken } from "@/lib/auth";
import { sameOrigin } from "@/lib/security";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  if (!(await sameOrigin(request))) return NextResponse.json({ error: "Cross-origin requests are not allowed." }, { status: 403 });
  try {
    const body = await request.json();
    if (typeof body.token !== "string" || body.token.length < 20) {
      return NextResponse.json({ error: "The verification link is invalid or expired." }, { status: 400 });
    }
    const now = new Date();
    const userId = await getDb().transaction(async (tx) => {
      const consumed = await tx.update(emailVerificationTokens)
        .set({ consumedAt: now })
        .where(and(
          eq(emailVerificationTokens.tokenHash, hashToken(body.token)),
          gt(emailVerificationTokens.expiresAt, now),
          isNull(emailVerificationTokens.consumedAt),
        ))
        .returning({ userId: emailVerificationTokens.userId });
      const matchedUserId = consumed[0]?.userId;
      if (!matchedUserId) return null;
      await tx.update(users).set({ emailVerifiedAt: now, status: "active", updatedAt: now }).where(eq(users.id, matchedUserId));
      return matchedUserId;
    });
    if (!userId) return NextResponse.json({ error: "The verification link is invalid, expired or already used." }, { status: 400 });
    return NextResponse.json({ message: "Email verified. You can now sign in." });
  } catch (error) {
    console.error("Email verification failed", error);
    return NextResponse.json({ error: "Email verification is temporarily unavailable." }, { status: 500 });
  }
}
