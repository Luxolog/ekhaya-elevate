import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { competitorIntelligenceReports, websiteProspects } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { auditPublicWebsite } from "@/lib/website-audit";
import { allowAttempt, sameOrigin } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function ownerOnly() {
  const user = await getCurrentUser();
  const email = process.env.OWNER_EMAIL?.trim().toLowerCase();
  return user && user.owner && email && user.email.toLowerCase() === email ? user : null;
}

const schema = z.object({
  prospectId: z.string().uuid(),
  competitorUrls: z.array(z.string().trim().min(4).max(2048)).min(1).max(3),
}).strict();

function normalizePublicUrl(value: string) {
  const url = new URL(value.includes("://") ? value : "https://" + value);
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password ||
      (url.port && !["80","443"].includes(url.port)) ||
      (url.protocol === "http:" && url.port === "443") ||
      (url.protocol === "https:" && url.port === "80")) {
    throw new Error("Only public HTTP or HTTPS website URLs on standard ports are supported.");
  }
  url.hash = "";
  return url.toString();
}

export async function GET(request: NextRequest) {
  const user = await ownerOnly();
  if (!user) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const prospectId = new URL(request.url).searchParams.get("prospectId");
  if (!prospectId) return NextResponse.json({ error: "Prospect ID is required." }, { status: 400 });
  const rows = await getDb().select({ id: competitorIntelligenceReports.id, snapshot: competitorIntelligenceReports.snapshot, createdAt: competitorIntelligenceReports.createdAt })
    .from(competitorIntelligenceReports)
    .where(and(eq(competitorIntelligenceReports.prospectId, prospectId), eq(competitorIntelligenceReports.ownerUserId, user.id)))
    .orderBy(desc(competitorIntelligenceReports.createdAt)).limit(10);
  return NextResponse.json({ reports: rows });
}

export async function POST(request: NextRequest) {
  const user = await ownerOnly();
  if (!user) return NextResponse.json({ error: "Not found." }, { status: 404 });
  if (!(await sameOrigin(request))) return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  if (!(await allowAttempt("competitor-intelligence:" + user.id, 2, 24 * 60 * 60 * 1000))) {
    return NextResponse.json({ error: "Competitor comparison limit reached. Try again tomorrow." }, { status: 429 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Select a prospect and enter between one and three competitor websites." }, { status: 400 });

  const [prospect] = await getDb().select().from(websiteProspects)
    .where(and(eq(websiteProspects.id, parsed.data.prospectId), eq(websiteProspects.ownerUserId, user.id), isNull(websiteProspects.archivedAt))).limit(1);
  if (!prospect) return NextResponse.json({ error: "Prospect not found." }, { status: 404 });
  if (!prospect.websiteUrl) return NextResponse.json({ error: "Add the prospect's public website before comparing competitors." }, { status: 400 });

  let primaryUrl: string;
  let competitorUrls: string[];
  try {
    primaryUrl = normalizePublicUrl(prospect.websiteUrl);
    competitorUrls = parsed.data.competitorUrls.map(normalizePublicUrl);
    const primaryHost = new URL(primaryUrl).hostname.toLowerCase().replace(/^www\./, "");
    const hosts = competitorUrls.map((value) => new URL(value).hostname.toLowerCase().replace(/^www\./, ""));
    if (hosts.some((host) => host === primaryHost) || new Set(hosts).size !== hosts.length) {
      return NextResponse.json({ error: "Competitor websites must be unique and different from the prospect website." }, { status: 400 });
    }
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Invalid website URL." }, { status: 400 });
  }

  try {
    const primary = await auditPublicWebsite(primaryUrl);
    const competitors = [];
    for (const websiteUrl of competitorUrls) {
      try {
        const result = await auditPublicWebsite(websiteUrl);
        competitors.push({ websiteUrl, status: "audited", result });
      } catch (error) {
        competitors.push({ websiteUrl, status: "unavailable", error: error instanceof Error ? error.message : "Website could not be audited." });
      }
    }
    const snapshot = {
      reportFormat: "ekhaya-elevate-competitor-intelligence-v1",
      comparisonDate: new Date().toISOString(),
      prospect: { id: prospect.id, name: prospect.name, websiteUrl: primaryUrl },
      primary: { websiteUrl: primaryUrl, status: "audited", result: primary },
      competitors,
      methodology: {
        source: "Public website HTML and HTTP response evidence collected by Ekhaya Elevate.",
        comparison: "Same scanner rules and limits are applied independently to each website.",
        limitations: [
          "This is a limited public website health comparison, not a full SEO platform or market-share report.",
          "No keyword positions, search impressions, clicks, visitor traffic, revenue or conversion rates are inferred.",
          "Competitor results are point-in-time observations and may vary by location, device, content and time.",
          "Search Console metrics are excluded unless the website owner separately authorises a verified connection.",
        ],
      },
    };
    const [saved] = await getDb().insert(competitorIntelligenceReports).values({
      prospectId: prospect.id, ownerUserId: user.id, snapshot,
    }).returning({ id: competitorIntelligenceReports.id, createdAt: competitorIntelligenceReports.createdAt });
    return NextResponse.json({ report: { ...saved, snapshot } }, { status: 201 });
  } catch (error) {
    console.error("Competitor intelligence comparison failed", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Competitor comparison could not be completed." }, { status: 422 });
  }
}
