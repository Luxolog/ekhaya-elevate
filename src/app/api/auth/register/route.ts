import { NextRequest, NextResponse } from "next/server";
import { hash } from "bcryptjs";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { emailVerificationTokens, users } from "@/db/schema";
import { createOpaqueToken, hashToken } from "@/lib/auth";
import { sendVerificationEmail } from "@/lib/email";
import { allowAttempt, requestIp, sameOrigin } from "@/lib/security";

export const runtime = "nodejs";
const schema = z.object({
  fullName: z.string().trim().min(2).max(160),
  email: z.email().max(254),
  password: z.string().min(12).max(128),
  acceptTerms: z.literal(true),
});

export async function POST(request: NextRequest) {
  if (!(await sameOrigin(request))) return NextResponse.json({ error: "Cross-origin requests are not allowed." }, { status: 403 });
  try {
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Enter a valid name, email, password of at least 12 characters, and accept the terms." }, { status: 400 });
    const fullName = parsed.data.fullName;
    const email = parsed.data.email.trim();
    const emailNormalized = email.toLowerCase();
    if (!(await allowAttempt("register-ip:" + requestIp(request), 12)) || !(await allowAttempt("register-email:" + emailNormalized, 4))) {
      return NextResponse.json({ error: "Too many registration attempts. Please try again later." }, { status: 429 });
    }
    const existing = await getDb().select({ id: users.id }).from(users).where(eq(users.emailNormalized, emailNormalized)).limit(1);
    if (existing.length) return NextResponse.json({ error: "An account with this email already exists. Try signing in or contact support." }, { status: 409 });
    const passwordHash = await hash(parsed.data.password, 12);
    const token = createOpaqueToken();
    const userId = await getDb().transaction(async (tx) => {
      const inserted = await tx.insert(users).values({
        fullName, email, emailNormalized, passwordHash, status: "pending_verification", owner: false,
      }).returning({ id: users.id });
      const createdUserId = inserted[0]?.id;
      if (!createdUserId) throw new Error("Could not create the account.");
      await tx.insert(emailVerificationTokens).values({
        userId: createdUserId, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      });
      return createdUserId;
    });
    try {
      await sendVerificationEmail(email, token);
    } catch (mailError) {
      console.error("Verification email delivery failed", mailError);
      return NextResponse.json({ error: "Your account was created but the verification email could not be sent. Email delivery needs configuration before you can continue." }, { status: 503 });
    }
    return NextResponse.json({ message: "Account created. Check your email for a verification link." }, { status: 201 });
  } catch (error) {
    console.error("Merchant registration failed", error);
    return NextResponse.json({ error: "Registration is temporarily unavailable. Please try again." }, { status: 500 });
  }
}
