import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth/server";
import { sql } from "@/db";

const businessInput = z.object({
  name: z.string().trim().min(2).max(180),
  industry: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  websiteUrl: z.string().trim().url().max(2000).optional().or(z.literal("")),
  province: z.string().trim().max(80).optional().or(z.literal("")),
  city: z.string().trim().max(100).optional().or(z.literal("")),
});

export async function POST(request: Request) {
  const { data: session } = await auth.getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in before registering a business." }, { status: 401 });
  }

  const parsed = businessInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Please provide a valid business name, industry and contact email." }, { status: 400 });
  }

  const userId = session.user.id;
  const existing = await sql`SELECT business_id FROM business_memberships WHERE auth_user_id = ${userId} AND status = 'active' ORDER BY created_at ASC LIMIT 1`;
  const data = parsed.data;
  if (existing.length) {
    try {
      const updated = await sql`
        UPDATE businesses b SET name=${data.name}, industry=${data.industry}, email=${data.email},
          phone=${data.phone || null}, website_url=${data.websiteUrl || null},
          province=${data.province || null}, city=${data.city || null}, updated_at=now()
        FROM business_memberships m
        WHERE b.id=m.business_id AND m.business_id=${existing[0].business_id}
          AND m.auth_user_id=${userId} AND m.status='active'
        RETURNING b.id, b.name
      `;
      if (!updated.length) return NextResponse.json({ error: "Business workspace not found for this account." }, { status: 404 });
      return NextResponse.json({ business: updated[0], message: "Business details updated." }, { status: 200 });
    } catch (error) {
      console.error("Elevate business update failed", error);
      return NextResponse.json({ error: "We couldn't update your business details. Please try again." }, { status: 500 });
    }
  }
  const slug = `${data.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 120)}-${crypto.randomUUID().slice(0, 8)}`;

  try {
    const created = await sql`
      WITH new_business AS (
        INSERT INTO businesses (name, slug, industry, email, phone, website_url, province, city, country_code, onboarding_status)
        VALUES (${data.name}, ${slug}, ${data.industry}, ${data.email}, ${data.phone || null}, ${data.websiteUrl || null}, ${data.province || null}, ${data.city || null}, 'ZA', 'in_progress')
        RETURNING id
      ), owner_link AS (
        INSERT INTO business_memberships (business_id, auth_user_id, role, status)
        SELECT id, ${userId}, 'owner', 'active' FROM new_business
        RETURNING business_id
      ), initial_profile AS (
        INSERT INTO business_profiles (business_id)
        SELECT business_id FROM owner_link
        RETURNING business_id
      ), trial AS (
        INSERT INTO subscriptions (business_id, status, trial_starts_at, trial_ends_at, activation_fee, monthly_fee, billing_day, grace_ends_on_day)
        SELECT business_id, 'trialing', now(), now() + interval '14 days', 0.00, 199.00, 1, 5 FROM initial_profile
        RETURNING business_id
      )
      SELECT businesses.id, businesses.name FROM businesses JOIN trial ON trial.business_id = businesses.id
    `;
    return NextResponse.json({ business: created[0], message: "Business workspace created." }, { status: 201 });
  } catch (error) {
    console.error("Elevate onboarding failed", error);
    return NextResponse.json({ error: "We couldn't create your workspace. Please try again." }, { status: 500 });
  }
}
