import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { activityLogs, businessMemberships, generatedContent } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { sameOrigin } from "@/lib/security";

export const runtime = "nodejs";

const schema = z.object({ status: z.enum(["approved", "rejected"]) });

export async function PATCH(request: NextRequest, context: { params: Promise<{ businessId: string; contentId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
  if (!(await sameOrigin(request))) return NextResponse.json({ error: "Cross-origin requests are not allowed." }, { status: 403 });

  try {
    const { businessId, contentId } = await context.params;
    const membership = await getDb().select({ id: businessMemberships.id })
      .from(businessMemberships)
      .where(and(eq(businessMemberships.businessId, businessId), eq(businessMemberships.userId, user.id)))
      .limit(1);
    if (!membership.length) return NextResponse.json({ error: "Business not found." }, { status: 404 });

    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Choose approve or reject for this draft." }, { status: 400 });
    const now = new Date();
    const updated = await getDb().update(generatedContent).set({
      status: parsed.data.status,
      approvedAt: parsed.data.status === "approved" ? now : null,
      updatedAt: now,
    }).where(and(eq(generatedContent.id, contentId), eq(generatedContent.businessId, businessId)))
      .returning({ id: generatedContent.id, status: generatedContent.status, approvedAt: generatedContent.approvedAt });
    if (!updated.length) return NextResponse.json({ error: "Draft not found." }, { status: 404 });

    await getDb().insert(activityLogs).values({
      businessId,
      actorId: user.id,
      action: parsed.data.status === "approved" ? "content.draft_approved" : "content.draft_rejected",
      entityType: "generated_content",
      entityId: contentId,
      details: { status: parsed.data.status },
    });
    return NextResponse.json({ draft: updated[0], message: parsed.data.status === "approved" ? "Draft approved. It has not been published." : "Draft rejected." });
  } catch (error) {
    console.error("Draft approval update failed", error);
    return NextResponse.json({ error: "We could not update this draft." }, { status: 500 });
  }
}
