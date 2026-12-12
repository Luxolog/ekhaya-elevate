import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { prospectActivities, prospectAudits, websiteAudits, websiteProspects } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { allowAttempt, sameOrigin } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const stages = ["new_lead","researching","audit_completed","report_sent","contacted","meeting_scheduled","proposal_sent","negotiation","converted","not_interested","lost"] as const;
const stageLabels: Record<(typeof stages)[number], string> = {
  new_lead:"New Lead", researching:"Researching", audit_completed:"Audit Completed",
  report_sent:"Report Sent", contacted:"Contacted", meeting_scheduled:"Meeting Scheduled",
  proposal_sent:"Proposal Sent", negotiation:"Negotiation", converted:"Converted",
  not_interested:"Not Interested", lost:"Lost",
};

async function ownerOnly() {
  const user = await getCurrentUser();
  const configuredOwner = process.env.OWNER_EMAIL?.trim().toLowerCase();
  return user && user.owner && configuredOwner && user.email.toLowerCase() === configuredOwner ? user : null;
}
function normalizeDomain(value?: string | null) {
  if (!value) return null;
  try { return new URL(value.includes("://") ? value : "https://" + value).hostname.toLowerCase().replace(/^www\./, ""); }
  catch { return null; }
}

const createSchema = z.object({
  name:z.string().trim().min(1).max(180),
  websiteUrl:z.string().trim().max(2048).nullable().optional(),
  email:z.string().trim().email().max(254).nullable().optional(),
  phone:z.string().trim().max(40).nullable().optional(),
  whatsapp:z.string().trim().max(40).nullable().optional(),
  industry:z.string().trim().max(120).nullable().optional(),
  location:z.string().trim().max(180).nullable().optional(),
  contactPerson:z.string().trim().max(160).nullable().optional(),
  leadSource:z.string().trim().max(80).nullable().optional(),
  estimatedValue:z.string().regex(/^\d{1,10}(\.\d{1,2})?$/).nullable().optional(),
  notes:z.string().max(10000).nullable().optional(),
  nextFollowUpAt:z.string().datetime().nullable().optional(),
  auditId:z.string().uuid().nullable().optional(),
}).strict();

export async function GET() {
  const user = await ownerOnly();
  if (!user) return NextResponse.json({error:"Not found."},{status:404});
  const db=getDb();
  const prospects=await db.select().from(websiteProspects)
    .where(and(eq(websiteProspects.ownerUserId,user.id),isNull(websiteProspects.archivedAt)))
    .orderBy(desc(websiteProspects.updatedAt)).limit(250);
  return NextResponse.json({prospects, stages:stageLabels});
}

export async function POST(request:NextRequest) {
  const user=await ownerOnly();
  if(!user) return NextResponse.json({error:"Not found."},{status:404});
  if(!(await sameOrigin(request))) return NextResponse.json({error:"Cross-origin request blocked."},{status:403});
  if(!(await allowAttempt("prospect-create:"+user.id,30))) return NextResponse.json({error:"Too many requests."},{status:429});
  const parsed=createSchema.safeParse(await request.json().catch(()=>null));
  if(!parsed.success) return NextResponse.json({error:"Check the prospect details and try again.",issues:parsed.error.flatten()},{status:400});
  const data=parsed.data, domain=normalizeDomain(data.websiteUrl);
  const db=getDb();
  if(domain){
    const duplicate=await db.select({id:websiteProspects.id,name:websiteProspects.name})
      .from(websiteProspects).where(and(eq(websiteProspects.ownerUserId,user.id),eq(websiteProspects.normalizedDomain,domain),isNull(websiteProspects.archivedAt))).limit(1);
    if(duplicate.length) return NextResponse.json({error:"A prospect with this website domain already exists.",duplicate:duplicate[0]},{status:409});
  }
  if(data.auditId){
    const audit=await db.select({id:websiteAudits.id,websiteUrl:websiteAudits.websiteUrl,prospectName:websiteAudits.prospectName})
      .from(websiteAudits).where(and(eq(websiteAudits.id,data.auditId),eq(websiteAudits.ownerUserId,user.id))).limit(1);
    if(!audit.length) return NextResponse.json({error:"The selected audit was not found."},{status:404});
  }
  const inserted=await db.insert(websiteProspects).values({
    ownerUserId:user.id,name:data.name,websiteUrl:data.websiteUrl||null,normalizedDomain:domain,
    email:data.email||null,phone:data.phone||null,whatsapp:data.whatsapp||null,
    industry:data.industry||null,location:data.location||null,contactPerson:data.contactPerson||null,
    leadSource:data.leadSource||"website_audit",estimatedValue:data.estimatedValue||null,
    notes:data.notes||null,nextFollowUpAt:data.nextFollowUpAt?new Date(data.nextFollowUpAt):null,
  }).returning();
  const prospect=inserted[0];
  await db.insert(prospectActivities).values({
    prospectId:prospect.id,ownerUserId:user.id,actorUserId:user.id,activityType:"created",
    title:"Prospect created",body:"Prospect added to the acquisition pipeline.",
  });
  if(data.auditId){
    await db.insert(prospectAudits).values({prospectId:prospect.id,auditId:data.auditId,ownerUserId:user.id});
    await db.insert(prospectActivities).values({
      prospectId:prospect.id,ownerUserId:user.id,actorUserId:user.id,activityType:"audit_linked",
      title:"Website audit associated",body:"An existing website audit snapshot was linked to this prospect.",
      metadata:{auditId:data.auditId},
    });
  }
  return NextResponse.json({prospect},{status:201});
}
