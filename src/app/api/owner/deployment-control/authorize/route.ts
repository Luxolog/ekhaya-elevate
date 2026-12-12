import { createHash, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { allowAttempt, sameOrigin } from "@/lib/security";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  if (!(await sameOrigin(request))) return NextResponse.json({ error: "Cross-origin requests are not allowed." }, { status: 403 });
  const user = await getCurrentUser();
  const ownerEmail = process.env.OWNER_EMAIL?.trim().toLowerCase();
  if (!user || !user.owner || !ownerEmail || user.email.toLowerCase() !== ownerEmail) {
    return NextResponse.json({ error: "Owner access is required." }, { status: 403 });
  }
  if (!(await allowAttempt("deployment-authority:" + user.id, 5, 15 * 60 * 1000))) {
    return NextResponse.json({ error: "Too many attempts. Try again later." }, { status: 429 });
  }
  const body = await request.json().catch(() => null) as { authority?: unknown } | null;
  const supplied = typeof body?.authority === "string" ? body.authority : "";
  const expected = process.env.DEPLOYMENT_APPROVAL_SECRET;
  if (!expected || !supplied) return NextResponse.json({ error: "Deployment authority is not configured or was not supplied." }, { status: 503 });
  const suppliedHash = createHash("sha256").update(supplied).digest();
  const expectedHash = createHash("sha256").update(expected).digest();
  if (!timingSafeEqual(suppliedHash, expectedHash)) {
    return NextResponse.json({ error: "Deployment authority was not accepted." }, { status: 403 });
  }
  return NextResponse.json({ authorised: true, message: "Deployment authority accepted. Deployment remains a separate action." });
}
