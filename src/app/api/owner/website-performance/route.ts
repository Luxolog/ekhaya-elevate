import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { websiteAudits, websitePerformanceAudits } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { auditWebsitePerformance } from "@/lib/website-performance";
import { allowAttempt, sameOrigin } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function ownerOnly() {
  const user = await getCurrentUser();
  const configuredOwner = process.env.OWNER_EMAIL?.trim().toLowerCase();
  if (!user || !user.owner || !configuredOwner || user.email.toLowerCase() !== configuredOwner) return null;
  return user;
}

export async function GET(request: NextRequest) {
  const user = await ownerOnly();
  if (!user) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const auditId = new URL(request.url).searchParams.get("auditId");
  if (!auditId) return NextResponse.json({ error: "Audit ID is required." }, { status: 400 });
  const rows = await getDb().select().from(websitePerformanceAudits)
    .where(and(eq(websitePerformanceAudits.websiteAuditId, auditId), eq(websitePerformanceAudits.ownerUserId, user.id)))
    .orderBy(desc(websitePerformanceAudits.createdAt)).limit(1);
  return NextResponse.json({ performance: rows[0] || null });
}

const schema = z.object({ auditId: z.string().uuid() }).strict();

export async function POST(request: NextRequest) {
  const user = await ownerOnly();
  if (!user) return NextResponse.json({ error: "Not found." }, { status: 404 });
  if (!(await sameOrigin(request))) return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  if (!(await allowAttempt("website-performance:" + user.id, 3, 60 * 60 * 1000))) {
    return NextResponse.json({ error: "Performance scan limit reached. Try again later." }, { status: 429 });
  }
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Select a saved website audit first." }, { status: 400 });
  const [audit] = await getDb().select().from(websiteAudits)
    .where(and(eq(websiteAudits.id, parsed.data.auditId), eq(websiteAudits.ownerUserId, user.id))).limit(1);
  if (!audit) return NextResponse.json({ error: "Website audit not found." }, { status: 404 });
  try {
    const result = await auditWebsitePerformance(audit.finalUrl || audit.websiteUrl);
    const [saved] = await getDb().insert(websitePerformanceAudits).values({
      websiteAuditId: audit.id, ownerUserId: user.id,
      websiteUrl: result.websiteUrl, result,
    }).returning();
    return NextResponse.json({ performance: saved }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Performance analysis failed.";
    return NextResponse.json({ error: message }, { status: 422 });
  }
}
