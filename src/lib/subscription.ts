import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { subscriptions } from "@/db/schema";

export type BusinessSubscriptionAccess = {
  allowed: boolean;
  status: string | null;
  reason: "active" | "trial" | "grace_period" | "missing" | "expired" | "suspended";
};

/** Enforces subscription access and suspends expired trials or overdue accounts; it never marks an invoice paid or changes payment status. */
export async function getBusinessSubscriptionAccess(businessId: string): Promise<BusinessSubscriptionAccess> {
  const rows = await getDb().select({
    id: subscriptions.id,
    status: subscriptions.status,
    trialEndsAt: subscriptions.trialEndsAt,
    graceEndsOnDay: subscriptions.graceEndsOnDay,
  }).from(subscriptions).where(eq(subscriptions.businessId, businessId)).limit(1);
  const subscription = rows[0];
  if (!subscription) return { allowed: false, status: null, reason: "missing" };
  if (subscription.status === "active") return { allowed: true, status: subscription.status, reason: "active" };
  if (subscription.status === "trialing") {
    const allowed = subscription.trialEndsAt.getTime() > Date.now();
    if (!allowed) {
      const now = new Date();
      await getDb().update(subscriptions)
        .set({ status: "suspended", suspendedAt: now, updatedAt: now })
        .where(and(eq(subscriptions.id, subscription.id), eq(subscriptions.status, "trialing")));
    }
    return { allowed, status: allowed ? subscription.status : "suspended", reason: allowed ? "trial" : "expired" };
  }
  if (subscription.status === "past_due") {
    const allowed = new Date().getDate() <= subscription.graceEndsOnDay;
    if (!allowed) {
      const now = new Date();
      await getDb().update(subscriptions)
        .set({ status: "suspended", suspendedAt: now, updatedAt: now })
        .where(and(eq(subscriptions.id, subscription.id), eq(subscriptions.status, "past_due")));
    }
    return { allowed, status: allowed ? subscription.status : "suspended", reason: allowed ? "grace_period" : "suspended" };
  }
  return { allowed: false, status: subscription.status, reason: "suspended" };
}
