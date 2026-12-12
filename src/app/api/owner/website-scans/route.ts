import { createHash } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { authRateLimits, websiteProspects, websiteScanPages, websiteScans } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { runWebsiteScan } from "@/lib/website-intelligence/scanner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  const ownerEmail = process.env.OWNER_EMAIL?.trim().toLowerCase();
  if (!user || !user.owner || !ownerEmail || user.email.toLowerCase() !== ownerEmail) {
    return NextResponse.json({ error: "Owner access is required." }, { status: 403 });
  }

  const rateKey = createHash("sha256").update("website-scan:" + user.id).digest("hex");
  const now = new Date();
  const cutoff = new Date(now.getTime() - 60_000);
  try {
    await getDb().insert(authRateLimits).values({ keyHash: rateKey, windowStartedAt: now, attempts: 1, updatedAt: now })
      .onConflictDoUpdate({
        target: authRateLimits.keyHash,
        set: {
          attempts: sql\`case when \${authRateLimits.windowStartedAt} < \${cutoff} then 1 else \${authRateLimits.attempts} + 1 end\`,
          windowStartedAt: sql\`case when \${authRateLimits.windowStartedAt} < \${cutoff} then \${now} else \${authRateLimits.windowStartedAt} end\`,
          updatedAt: now,
        },
      });
    const limits = await getDb().select({ attempts: authRateLimits.attempts }).from(authRateLimits).where(eq(authRateLimits.keyHash, rateKey)).limit(1);
    if ((limits[0]?.attempts || 0) > 3) return NextResponse.json({ error: "Scan limit reached. Please wait one minute before starting another scan." }, { status: 429 });

    const body = await request.json().catch(() => null) as { url?: unknown; businessName?: unknown; contactName?: unknown; email?: unknown; phone?: unknown } | null;
    if (!body || typeof body.url !== "string") return NextResponse.json({ error: "A website URL is required." }, { status: 400 });
    const businessName = typeof body.businessName === "string" ? body.businessName.trim().slice(0, 180) : null;
    const contactName = typeof body.contactName === "string" ? body.contactName.trim().slice(0, 160) : null;
    const email = typeof body.email === "string" ? body.email.trim().slice(0, 254) : null;
    const phone = typeof body.phone === "string" ? body.phone.trim().slice(0, 40) : null;

    const [prospect] = await getDb().insert(websiteProspects).values({
      ownerUserId: user.id,
      businessName: businessName || null,
      websiteUrl: body.url.trim().slice(0, 2048),
      contactName: contactName || null,
      email: email || null,
      phone: phone || null,
      status: "new_prospect",
    }).returning({ id: websiteProspects.id });

    const [scan] = await getDb().insert(websiteScans).values({
      prospectId: prospect.id,
      requestedUrl: body.url.trim().slice(0, 2048),
      status: "running",
      startedAt: new Date(),
    }).returning({ id: websiteScans.id });

    try {
      const result = await runWebsiteScan(body.url);
      await getDb().transaction(async (tx) => {
        await tx.update(websiteScans).set({
          finalUrl: result.finalUrl,
          status: "completed",
          score: result.score,
          summary: "Website health score " + result.score + "/100 based on " + result.pagesScanned + " sampled page(s).",
          evidence: result as unknown as Record<string, unknown>,
          completedAt: new Date(),
        }).where(eq(websiteScans.id, scan.id));
        if (result.pages.length) await tx.insert(websiteScanPages).values(result.pages.map((page) => ({
          scanId: scan.id,
          url: page.url,
          httpStatus: page.status,
          title: page.title,
          metaDescription: page.metaDescription,
          h1Count: page.h1Count,
          h2Count: page.h2Count,
          imageCount: page.imageCount,
          imagesMissingAlt: page.imagesMissingAlt,
          canonicalUrl: page.canonical,
          robotsDirective: page.robots,
          hasStructuredData: page.hasStructuredData,
          internalLinks: page.internalLinks,
          textLength: page.textLength,
        })));
        await tx.update(websiteProspects).set({ status: "scanned", updatedAt: new Date() }).where(eq(websiteProspects.id, prospect.id));
      });
      return NextResponse.json({ prospectId: prospect.id, scanId: scan.id, result }, { status: 201 });
    } catch (error) {
      const message = error instanceof Error ? error.message : "The website scan could not be completed.";
      await getDb().update(websiteScans).set({ status: "failed", errorCode: "scan_failed", summary: message.slice(0, 500), completedAt: new Date() }).where(eq(websiteScans.id, scan.id));
      return NextResponse.json({ prospectId: prospect.id, scanId: scan.id, error: message }, { status: 422 });
    }
  } catch (error) {
    console.error("Website Intelligence scan request failed", error);
    return NextResponse.json({ error: "The scan could not be saved. Please try again." }, { status: 500 });
  }
}
