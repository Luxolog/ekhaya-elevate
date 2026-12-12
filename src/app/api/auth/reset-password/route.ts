import { NextRequest, NextResponse } from "next/server";
import { hash } from "bcryptjs";
import { and, eq, gt, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { authSessions, passwordResetTokens, users } from "@/db/schema";
import { sameOrigin } from "@/lib/security";
import { hashToken } from "@/lib/auth";

export const runtime = "nodejs";
const schema = z.object({ token: z.string().min(20), password: z.string().min(12).max(128) });

export async function POST(request: NextRequest) {
  if (!(await sameOrigin(request))) return NextResponse.json({ error: "Cross-origin requests are not allowed." }, { status: 403 });
  try {
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "The reset link is invalid or the new password does not meet the requirements." }, { status: 400 });
    const now = new Date();
    const passwordHash = await hash(parsed.data.password, 12);
    const updated = await getDb().transaction(async (tx) => {
      const consumed = await tx.update(passwordResetTokens).set({ consumedAt: now })
        .where(and(
          eq(passwordResetTokens.tokenHash, hashToken(parsed.data.token)),
          gt(passwordResetTokens.expiresAt, now),
          isNull(passwordResetTokens.consumedAt),
        )).returning({ userId: passwordResetTokens.userId });
      const userId = consumed[0]?.userId;
      if (!userId) return false;
      await tx.update(users).set({ passwordHash, updatedAt: now }).where(eq(users.id, userId));
      await tx.update(authSessions).set({ revokedAt: now }).where(and(eq(authSessions.userId, userId), isNull(authSessions.revokedAt)));
      return true;
    });
    if (!updated) return NextResponse.json({ error: "The reset link is invalid, expired or already used." }, { status: 400 });
    return NextResponse.json({ message: "Password updated. Sign in with your new password." });
  } catch (error) {
    console.error("Password reset failed", error);
    return NextResponse.json({ error: "Password reset is temporarily unavailable." }, { status: 500 });
  }
}
