import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, isNull, max } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { prospectAudits, prospectReports, prospectServices, websiteAudits, websitePerformanceAudits, websiteProspects } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { allowAttempt, sameOrigin } from "@/lib/security";
import { buildProspectReportSnapshot } from "@/lib/prospect-workflows";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
async function ownerOnly() {
  const user = await getCurrentUser();
  const email = process.env.OWNER_EMAIL?.trim().toLowerCase();
  return user && user.owner && email && user.email.toLowerCase() === email ? user : null;
}
const createSchema = z.object({ title: z.string().trim().min(1).max(220).optional() }).strict();

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await ownerOnly();
  if (!user) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const { id } = await params;
  const db = getDb();
  const prospect = await db.select({ id: websiteProspects.id }).from(websiteProspects)
    .where(and(eq(websiteProspects.id, id), eq(websiteProspects.ownerUserId, user.id), isNull(websiteProspects.archivedAt))).limit(1);
  if (!prospect.length) return NextResponse.json({ error: "Prospect not found." }, { status: 404 });
  const reports = await db.select({ id: prospectReports.id, version: prospectReports.version, title: prospectReports.title, auditId: prospectReports.auditId, createdAt: prospectReports.createdAt })
    .from(prospectReports).where(and(eq(prospectReports.prospectId, id), eq(prospectReports.ownerUserId, user.id)))
    .orderBy(desc(prospectReports.version));
  return NextResponse.json({ reports });
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await ownerOnly();
  if (!user) return NextResponse.json({ error: "Not found." }, { status: 404 });
  if (!(await sameOrigin(request))) return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  if (!(await allowAttempt("prospect-workflow:" + user.id, 30))) return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  const parsed = createSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Invalid report request." }, { status: 400 });
  const { id } = await params;
  const db = getDb();
  try {
    const report = await db.transaction(async (tx) => {
      const prospectRows = await tx.select().from(websiteProspects)
        .where(and(eq(websiteProspects.id, id), eq(websiteProspects.ownerUserId, user.id), isNull(websiteProspects.archivedAt)))
        .limit(1).for("update");
      const prospect = prospectRows[0];
      if (!prospect) return null;
      const linked = await tx.select({ audit: websiteAudits }).from(prospectAudits)
        .innerJoin(websiteAudits, eq(websiteAudits.id, prospectAudits.auditId))
        .where(and(eq(prospectAudits.prospectId, id), eq(prospectAudits.ownerUserId, user.id), eq(websiteAudits.ownerUserId, user.id)))
        .orderBy(desc(websiteAudits.createdAt)).limit(1);
      const audit = linked[0]?.audit ?? null;
      const performanceRows = audit ? await tx.select().from(websitePerformanceAudits)
        .where(and(eq(websitePerformanceAudits.websiteAuditId, audit.id), eq(websitePerformanceAudits.ownerUserId, user.id)))
        .orderBy(desc(websitePerformanceAudits.createdAt)).limit(1) : [];
      const performance = performanceRows[0] ?? null;
      const services = await tx.select().from(prospectServices)
        .where(and(eq(prospectServices.prospectId, id), eq(prospectServices.ownerUserId, user.id)))
        .orderBy(desc(prospectServices.createdAt));
      const versionRows = await tx.select({ latest: max(prospectReports.version) }).from(prospectReports)
        .where(and(eq(prospectReports.prospectId, id), eq(prospectReports.ownerUserId, user.id)));
      const version = Number(versionRows[0]?.latest ?? 0) + 1;
      const snapshot = buildProspectReportSnapshot({
        prospect,
        audit,
        performance,
        services,
      });
      const title = parsed.data.title ?? `Website Opportunity Report — ${prospect.name}`;
      const inserted = await tx.insert(prospectReports).values({
        prospectId: id, ownerUserId: user.id, auditId: audit?.id ?? null,
        version, title, snapshot,
      }).returning({ id: prospectReports.id, version: prospectReports.version, title: prospectReports.title, auditId: prospectReports.auditId, createdAt: prospectReports.createdAt });
      return inserted[0] ?? null;
    });
    if (!report) return NextResponse.json({ error: "Prospect not found." }, { status: 404 });
    return NextResponse.json({ report }, { status: 201 });
  } catch (error) {
    console.error("Prospect report snapshot creation failed", error);
    return NextResponse.json({ error: "Report snapshot could not be created." }, { status: 500 });
  }
}
