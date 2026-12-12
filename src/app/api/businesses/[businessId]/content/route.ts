import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { activityLogs, businesses, businessMemberships, businessProfiles, generatedContent } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { getBusinessSubscriptionAccess } from "@/lib/subscription";
import { allowAttempt, sameOrigin } from "@/lib/security";
import { generateMarketingDraft } from "@/lib/ai";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  contentType: z.enum(["social_post", "business_description", "positioning_statement", "social_bio", "seo_title", "seo_description", "promotion"]),
  channel: z.enum(["website", "instagram", "facebook", "whatsapp", "google_business_profile"]),
  brief: z.string().trim().min(10).max(1200),
});

const labels: Record<string, string> = {
  social_post: "Social media post",
  business_description: "Business description",
  positioning_statement: "Brand positioning statement",
  social_bio: "Social media bio",
  seo_title: "SEO page title",
  seo_description: "SEO description",
  promotion: "Promotional copy",
};

async function hasMembership(userId: string, businessId: string) {
  const rows = await getDb().select({ id: businessMemberships.id })
    .from(businessMemberships)
    .where(and(eq(businessMemberships.userId, userId), eq(businessMemberships.businessId, businessId)))
    .limit(1);
  return rows.length > 0;
}

export async function GET(request: NextRequest, context: { params: Promise<{ businessId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
  const { businessId } = await context.params;
  if (!await hasMembership(user.id, businessId)) return NextResponse.json({ error: "Business not found." }, { status: 404 });
  const requestedLimit = Number(request.nextUrl.searchParams.get("limit") || "10");
  const limit = Number.isFinite(requestedLimit) ? Math.max(1, Math.min(20, Math.floor(requestedLimit))) : 10;
  const requestedOffset = Number(request.nextUrl.searchParams.get("offset") || "0");
  const offset = Number.isFinite(requestedOffset) ? Math.max(0, Math.min(10000, Math.floor(requestedOffset))) : 0;
  const drafts = await getDb().select({
    id: generatedContent.id,
    contentType: generatedContent.contentType,
    title: generatedContent.title,
    body: generatedContent.body,
    channel: generatedContent.channel,
    status: generatedContent.status,
    approvedAt: generatedContent.approvedAt,
    createdAt: generatedContent.createdAt,
  }).from(generatedContent)
    .where(eq(generatedContent.businessId, businessId))
    .orderBy(desc(generatedContent.createdAt))
    .limit(limit + 1).offset(offset);
  const hasMore = drafts.length > limit;
  return NextResponse.json({ drafts: drafts.slice(0, limit), hasMore, nextOffset: offset + Math.min(limit, drafts.length) });
}

export async function POST(request: NextRequest, context: { params: Promise<{ businessId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
  if (!(await sameOrigin(request))) return NextResponse.json({ error: "Cross-origin requests are not allowed." }, { status: 403 });

  const { businessId } = await context.params;
  if (!await hasMembership(user.id, businessId)) return NextResponse.json({ error: "Business not found." }, { status: 404 });
  const access = await getBusinessSubscriptionAccess(businessId);
  if (!access.allowed) return NextResponse.json({ error: "Your trial or subscription is not active. Restore access to generate new marketing drafts." }, { status: 402 });

  if (!process.env.AI_API_URL || !process.env.AI_API_KEY || !process.env.AI_MODEL) {
    return NextResponse.json({ error: "AI drafting is not configured yet. Add the approved AI provider settings to the server environment." }, { status: 503 });
  }
  if (!(await allowAttempt("content-generation:" + user.id + ":" + businessId, 8))) {
    return NextResponse.json({ error: "Draft limit reached for now. Please try again later." }, { status: 429 });
  }

  try {
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Choose a content type and channel, then provide a brief of at least 10 characters." }, { status: 400 });

    const rows = await getDb().select({
      name: businesses.name,
      industry: businesses.industry,
      category: businessProfiles.primaryCategory,
      city: businesses.city,
      description: businessProfiles.longDescription,
      positioningStatement: businessProfiles.positioningStatement,
      services: businessProfiles.services,
      keywords: businessProfiles.keywords,
    }).from(businesses)
      .innerJoin(businessProfiles, eq(businessProfiles.businessId, businesses.id))
      .where(eq(businesses.id, businessId))
      .limit(1);
    const business = rows[0];
    if (!business) return NextResponse.json({ error: "Business not found." }, { status: 404 });

    const generated = await generateMarketingDraft({
      ...parsed.data,
      business: {
        name: business.name,
        industry: business.industry,
        category: business.category,
        city: business.city,
        description: business.description,
        positioningStatement: business.positioningStatement,
        services: business.services || [],
        keywords: business.keywords || [],
      },
    });
    const title = labels[parsed.data.contentType] + " — " + business.name;
    const created = await getDb().insert(generatedContent).values({
      businessId,
      contentType: parsed.data.contentType,
      title,
      body: generated.body,
      channel: parsed.data.channel,
      status: "draft",
      metadata: { model: generated.model, brief: parsed.data.brief, generatedAt: new Date().toISOString() },
    }).returning({
      id: generatedContent.id,
      contentType: generatedContent.contentType,
      title: generatedContent.title,
      body: generatedContent.body,
      channel: generatedContent.channel,
      status: generatedContent.status,
      approvedAt: generatedContent.approvedAt,
      createdAt: generatedContent.createdAt,
    });
    const draft = created[0];
    if (!draft) throw new Error("The draft could not be saved.");
    await getDb().insert(activityLogs).values({
      businessId,
      actorId: user.id,
      action: "content.draft_generated",
      entityType: "generated_content",
      entityId: draft.id,
      details: { contentType: parsed.data.contentType, channel: parsed.data.channel, model: generated.model },
    });
    return NextResponse.json({ draft }, { status: 201 });
  } catch (error) {
    console.error("Marketing draft generation failed", error);
    return NextResponse.json({ error: "We could not generate a draft. Check the AI provider configuration and try again." }, { status: 502 });
  }
}
