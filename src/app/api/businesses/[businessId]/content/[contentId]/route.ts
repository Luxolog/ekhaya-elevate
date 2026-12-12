import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { activityLogs, businessMemberships, generatedContent } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { getBusinessSubscriptionAccess } from "@/lib/subscription";
import { sameOrigin } from "@/lib/security";

export const runtime = "nodejs";

const schema = z.object({
  status: z.enum(["approved", "rejected"]).optional(),
  body: z.string().trim().min(1).max(10000).optional(),
  title: z.string().trim().max(220).optional(),
}).refine((value) => value.status !== undefined || value.body !== undefined || value.title !== undefined);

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
    const access = await getBusinessSubscriptionAccess(businessId);
    if (!access.allowed) return NextResponse.json({ error: "Your trial or subscription is not active. Restore access to manage marketing drafts." }, { status: 402 });

    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Choose approve or reject for this draft." }, { status: 400 });
    const existing = await getDb().select({
      status: generatedContent.status,
    }).from(generatedContent)
      .where(and(eq(generatedContent.id, contentId), eq(generatedContent.businessId, businessId)))
      .limit(1);
    if (!existing.length) return NextResponse.json({ error: "Draft not found." }, { status: 404 });
    if (parsed.data.body !== undefined && existing[0].status === "approved") {
      return NextResponse.json({ error: "Approved drafts cannot be edited. Create a new draft instead." }, { status: 409 });
    }

    const now = new Date();
    const editing = parsed.data.body !== undefined || parsed.data.title !== undefined;
    const nextStatus = parsed.data.status ?? (editing ? "draft" : existing[0].status);
    const update: {
      status: string;
      approvedAt: Date | null;
      updatedAt: Date;
      body?: string;
      title?: string;
    } = {
      status: nextStatus,
      approvedAt: nextStatus === "approved" ? (existing[0].status === "approved" ? null : now) : null,
      updatedAt: now,
    };
    if (parsed.data.body !== undefined) update.body = parsed.data.body;
    if (parsed.data.title !== undefined) update.title = parsed.data.title;
    const updated = await getDb().update(generatedContent).set(update)
      .where(and(eq(generatedContent.id, contentId), eq(generatedContent.businessId, businessId)))
      .returning({
        id: generatedContent.id,
        status: generatedContent.status,
        approvedAt: generatedContent.approvedAt,
        body: generatedContent.body,
        title: generatedContent.title,
      });

    const action = editing ? "content.draft_edited" : parsed.data.status === "approved" ? "content.draft_approved" : "content.draft_rejected";
    await getDb().insert(activityLogs).values({
      businessId,
      actorId: user.id,
      action,
      entityType: "generated_content",
      entityId: contentId,
      details: { status: nextStatus, edited: editing },
    });
    const message = editing
      ? "Draft changes saved. Review it before approving."
      : parsed.data.status === "approved"
        ? "Draft approved. It has not been published."
        : "Draft rejected.";
    return NextResponse.json({ draft: updated[0], message });
  } catch (error) {
    console.error("Draft approval update failed", error);
    return NextResponse.json({ error: "We could not update this draft." }, { status: 500 });
  }
}
