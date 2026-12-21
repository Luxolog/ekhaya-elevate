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
  primaryCategory: z.string().trim().max(120).optional().or(z.literal("")),
  shortDescription: z.string().trim().max(1000).optional().or(z.literal("")),
  servicesText: z.string().max(5000).optional().or(z.literal("")),
  keywordsText: z.string().max(3000).optional().or(z.literal("")),
  seoTitle: z.string().trim().max(70).optional().or(z.literal("")),
  seoDescription: z.string().trim().max(170).optional().or(z.literal("")),
  socialBio: z.string().trim().max(500).optional().or(z.literal("")),
});

const lines = (value?: string) => (value || "").split(/\r?\n/).map(item => item.trim()).filter(Boolean).slice(0, 50);

export async function POST(request: Request) {
  const { data: session } = await auth.getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in before registering a business." }, { status: 401 });

  const parsed = businessInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Please provide valid business and profile details. Check the SEO title (70 characters) and description (170 characters) limits." }, { status: 400 });

  const userId = session.user.id;
  const data = parsed.data;
  const services = lines(data.servicesText);
  const keywords = lines(data.keywordsText);

  try {
    const existing = await sql`SELECT business_id FROM business_memberships WHERE auth_user_id = ${userId} AND status = 'active' ORDER BY created_at ASC LIMIT 1`;
    let business;
    if (existing.length) {
      const updated = await sql`
        WITH authorized_business AS (
          UPDATE businesses b SET name=${data.name}, industry=${data.industry}, email=${data.email},
            phone=${data.phone || null}, website_url=${data.websiteUrl || null},
            province=${data.province || null}, city=${data.city || null}, updated_at=now()
          FROM business_memberships m
          WHERE b.id=m.business_id AND m.business_id=${existing[0].business_id}
            AND m.auth_user_id=${userId} AND m.status='active'
          RETURNING b.id, b.name
        ), saved_profile AS (
          INSERT INTO business_profiles (business_id, primary_category, short_description, services, keywords, seo_title, seo_description, social_bio, updated_at)
          SELECT id, ${data.primaryCategory || null}, ${data.shortDescription || null}, ${JSON.stringify(services)}::jsonb, ${JSON.stringify(keywords)}::jsonb, ${data.seoTitle || null}, ${data.seoDescription || null}, ${data.socialBio || null}, now()
          FROM authorized_business
          ON CONFLICT (business_id) DO UPDATE SET primary_category=EXCLUDED.primary_category,
            short_description=EXCLUDED.short_description, services=EXCLUDED.services, keywords=EXCLUDED.keywords,
            seo_title=EXCLUDED.seo_title, seo_description=EXCLUDED.seo_description,
            social_bio=EXCLUDED.social_bio, updated_at=now()
          RETURNING business_id
        )
        SELECT authorized_business.id, authorized_business.name
        FROM authorized_business JOIN saved_profile ON saved_profile.business_id=authorized_business.id
      `;
      if (!updated.length) return NextResponse.json({ error: "Business workspace not found for this account." }, { status: 404 });
      business = updated[0];
      return NextResponse.json({ business, message: "Business and visibility profile saved." }, { status: 200 });
    }

    const slug = `${data.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 120)}-${crypto.randomUUID().slice(0, 8)}`;
    const created = await sql`
      WITH new_business AS (
        INSERT INTO businesses (name, slug, industry, email, phone, website_url, province, city, country_code, onboarding_status)
        VALUES (${data.name}, ${slug}, ${data.industry}, ${data.email}, ${data.phone || null}, ${data.websiteUrl || null}, ${data.province || null}, ${data.city || null}, 'ZA', 'in_progress')
        RETURNING id, name
      ), owner_link AS (
        INSERT INTO business_memberships (business_id, auth_user_id, role, status)
        SELECT id, ${userId}, 'owner', 'active' FROM new_business RETURNING business_id
      ), initial_profile AS (
        INSERT INTO business_profiles (business_id, primary_category, short_description, services, keywords, seo_title, seo_description, social_bio)
        SELECT business_id, ${data.primaryCategory || null}, ${data.shortDescription || null}, ${JSON.stringify(services)}::jsonb, ${JSON.stringify(keywords)}::jsonb, ${data.seoTitle || null}, ${data.seoDescription || null}, ${data.socialBio || null}
        FROM owner_link RETURNING business_id
      ), trial AS (
        INSERT INTO subscriptions (business_id, status, trial_starts_at, trial_ends_at, activation_fee, monthly_fee, billing_day, grace_ends_on_day)
        SELECT business_id, 'trialing', now(), now() + interval '14 days', 0.00, 199.00, 1, 5 FROM initial_profile RETURNING business_id
      )
      SELECT new_business.id, new_business.name FROM new_business JOIN trial ON trial.business_id = new_business.id
    `;
    return NextResponse.json({ business: created[0], message: "Business workspace and visibility profile created." }, { status: 201 });
  } catch (error) {
    console.error("Elevate onboarding save failed", error);
    return NextResponse.json({ error: "We couldn't save your business profile. Please try again." }, { status: 500 });
  }
}
