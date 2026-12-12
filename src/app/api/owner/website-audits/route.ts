import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { websiteAudits } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { auditPublicWebsite } from "@/lib/website-audit";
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
  const auditId = new URL(request.url).searchParams.get("id");
  if (auditId) {
    const [audit] = await getDb().select({
      id: websiteAudits.id, prospectName: websiteAudits.prospectName,
      websiteUrl: websiteAudits.websiteUrl, score: websiteAudits.score,
      httpStatus: websiteAudits.httpStatus, responseTimeMs: websiteAudits.responseTimeMs,
      createdAt: websiteAudits.createdAt, result: websiteAudits.result,
    }).from(websiteAudits).where(and(eq(websiteAudits.id, auditId), eq(websiteAudits.ownerUserId, user.id))).limit(1);
    if (!audit) return NextResponse.json({ error: "Audit not found." }, { status: 404 });
    return NextResponse.json({ audit });
  }
  const audits = await getDb().select({
    id: websiteAudits.id, prospectName: websiteAudits.prospectName,
    websiteUrl: websiteAudits.websiteUrl, score: websiteAudits.score,
    httpStatus: websiteAudits.httpStatus, responseTimeMs: websiteAudits.responseTimeMs,
    createdAt: websiteAudits.createdAt,
  }).from(websiteAudits).where(eq(websiteAudits.ownerUserId, user.id))
    .orderBy(desc(websiteAudits.createdAt)).limit(50);
  return NextResponse.json({ audits });
}

const scanSchema = z.object({
  websiteUrl: z.string().trim().min(4).max(2048),
  prospectName: z.string().trim().max(180).optional(),
}).strict();

export async function POST(request: NextRequest) {
  const user = await ownerOnly();
  if (!user) return NextResponse.json({ error: "Not found." }, { status: 404 });
  if (!(await sameOrigin(request))) return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  if (!(await allowAttempt("website-audit:" + user.id, 5, 60 * 60 * 1000))) {
    return NextResponse.json({ error: "Audit limit reached. Try again later." }, { status: 429 });
  }
  const body = await request.json().catch(() => null);
  const parsed = scanSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid public website URL." }, { status: 400 });

  try {
    const result = await auditPublicWebsite(parsed.data.websiteUrl);
    const inserted = await getDb().insert(websiteAudits).values({
      ownerUserId: user.id,
      prospectName: parsed.data.prospectName || null,
      websiteUrl: result.requestedUrl,
      finalUrl: result.finalUrl,
      score: result.score,
      httpStatus: result.httpStatus,
      responseTimeMs: result.responseTimeMs,
      result,
    }).returning({ id: websiteAudits.id, createdAt: websiteAudits.createdAt });
    return NextResponse.json({ audit: { id: inserted[0].id, ...result, createdAt: inserted[0].createdAt } }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "The website could not be audited.";
    return NextResponse.json({ error: message }, { status: 422 });
  }
}
