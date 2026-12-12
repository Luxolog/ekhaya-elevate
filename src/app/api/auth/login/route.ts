import { NextRequest, NextResponse } from "next/server";
import { compare } from "bcryptjs";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { createSession, SESSION_COOKIE } from "@/lib/auth";
import { allowAttempt, requestIp, sameOrigin } from "@/lib/security";

export const runtime = "nodejs";
const schema = z.object({ email: z.email().max(254), password: z.string().min(1).max(128) });

export async function POST(request: NextRequest) {
  if (!(await sameOrigin(request))) return NextResponse.json({ error: "Cross-origin requests are not allowed." }, { status: 403 });
  try {
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Enter your email address and password." }, { status: 400 });
    const emailNormalized = parsed.data.email.trim().toLowerCase();
    if (!(await allowAttempt("login-ip:" + requestIp(request), 30)) || !(await allowAttempt("login-email:" + emailNormalized, 8))) {
      return NextResponse.json({ error: "Too many sign-in attempts. Please try again later." }, { status: 429 });
    }
    const rows = await getDb().select().from(users).where(eq(users.emailNormalized, emailNormalized)).limit(1);
    const user = rows[0];
    if (!user || !(await compare(parsed.data.password, user.passwordHash))) {
      return NextResponse.json({ error: "Email or password is incorrect." }, { status: 401 });
    }
    if (!user.emailVerifiedAt) return NextResponse.json({ error: "Please verify your email before signing in." }, { status: 403 });
    if (user.status !== "active") return NextResponse.json({ error: "This account is not active. Contact Ekhaya support." }, { status: 403 });
    const session = await createSession(user.id);
    const response = NextResponse.json({ message: "Signed in successfully." });
    response.cookies.set(SESSION_COOKIE, session.token, {
      httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax",
      path: "/elevate/", expires: session.expiresAt,
    });
    await getDb().update(users).set({ lastLoginAt: new Date(), updatedAt: new Date() }).where(eq(users.id, user.id));
    return response;
  } catch (error) {
    console.error("Merchant login failed", error);
    return NextResponse.json({ error: "Sign-in is temporarily unavailable." }, { status: 500 });
  }
}
