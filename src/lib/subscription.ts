import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { subscriptions } from "@/db/schema";

export type BusinessSubscriptionAccess = {
  allowed: boolean;
  status: string | null;
  reason: "active" | "trial" | "grace_period" | "missing" | "expired" | "suspended";
};

/**
 * Read-only subscription gate shared by merchant workspace actions and APIs.
 * It never marks an invoice paid or mutates subscription state.
 */
export async function getBusinessSubscriptionAccess(businessId: string): Promise<BusinessSubscriptionAccess> {
  const rows = await getDb().select({
    status: subscriptions.status,
    trialEndsAt: subscriptions.trialEndsAt,
    graceEndsOnDay: subscriptions.graceEndsOnDay,
  }).from(subscriptions)
    .where(eq(subscriptions.businessId, businessId))
    .limit(1);
  const subscription = rows[0];
  if (!subscription) return { allowed: false, status: null, reason: "missing" };

  if (subscription.status === "active") {
    return { allowed: true, status: subscription.status, reason: "active" };
  }
  if (subscription.status === "trialing") {
    const allowed = subscription.trialEndsAt.getTime() > Date.now();
    return { allowed, status: subscription.status, reason: allowed ? "trial" : "expired" };
  }
  if (subscription.status === "past_due") {
    const day = new Date().getDate();
    const allowed = day <= subscription.graceEndsOnDay;
    return { allowed, status: subscription.status, reason: allowed ? "grace_period" : "suspended" };
  }
  return { allowed: false, status: subscription.status, reason: "suspended" };
}
