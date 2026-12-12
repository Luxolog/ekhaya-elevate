import { NextRequest, NextResponse } from "next/server";
import { revokeSession, SESSION_COOKIE } from "@/lib/auth";
import { sameOrigin } from "@/lib/security";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  if (!(await sameOrigin(request))) return NextResponse.json({ error: "Cross-origin requests are not allowed." }, { status: 403 });
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (token) {
    try { await revokeSession(token); }
    catch (error) { console.error("Session revocation failed", error); }
  }
  const response = NextResponse.json({ message: "Signed out." });
  response.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax",
    path: "/elevate/", maxAge: 0,
  });
  return response;
}
