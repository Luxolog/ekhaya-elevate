import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, isNull, ne } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { prospectActivities, prospectAudits, prospectServices, websiteAudits, websiteProspects } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { sameOrigin } from "@/lib/security";
import { normalizeProspectDomain } from "@/lib/prospect-domain";

export const runtime="nodejs";
export const dynamic="force-dynamic";
const stages=["new_lead","researching","audit_completed","report_sent","contacted","meeting_scheduled","proposal_sent","negotiation","converted","not_interested","lost"] as const;
async function ownerOnly(){const u=await getCurrentUser();const e=process.env.OWNER_EMAIL?.trim().toLowerCase();return u&&u.owner&&e&&u.email.toLowerCase()===e?u:null;}
const updateSchema=z.object({
 name:z.string().trim().min(1).max(180).optional(),websiteUrl:z.string().trim().max(2048).nullable().optional(),
 email:z.string().trim().email().max(254).nullable().optional(),phone:z.string().trim().max(40).nullable().optional(),
 whatsapp:z.string().trim().max(40).nullable().optional(),industry:z.string().trim().max(120).nullable().optional(),
 location:z.string().trim().max(180).nullable().optional(),contactPerson:z.string().trim().max(160).nullable().optional(),
 leadSource:z.string().trim().max(80).nullable().optional(),estimatedValue:z.string().regex(/^\d{1,10}(\.\d{1,2})?$/).nullable().optional(),
 notes:z.string().max(10000).nullable().optional(),nextFollowUpAt:z.string().datetime().nullable().optional(),
 lastContactAt:z.string().datetime().nullable().optional(),stage:z.enum(stages).optional(),
}).strict();
export async function GET(_request:NextRequest,{params}:{params:Promise<{id:string}>}){
 const user=await ownerOnly();if(!user)return NextResponse.json({error:"Not found."},{status:404});
 const {id}=await params;const db=getDb();
 const rows=await db.select().from(websiteProspects).where(and(eq(websiteProspects.id,id),eq(websiteProspects.ownerUserId,user.id),isNull(websiteProspects.archivedAt))).limit(1);
 if(!rows.length)return NextResponse.json({error:"Prospect not found."},{status:404});
 const [activities,services,audits]=await Promise.all([
  db.select().from(prospectActivities).where(and(eq(prospectActivities.prospectId,id),eq(prospectActivities.ownerUserId,user.id))).orderBy(desc(prospectActivities.createdAt)).limit(200),
  db.select().from(prospectServices).where(and(eq(prospectServices.prospectId,id),eq(prospectServices.ownerUserId,user.id))).orderBy(desc(prospectServices.createdAt)),
  db.select({linkId:prospectAudits.id,linkedAt:prospectAudits.createdAt,audit:websiteAudits}).from(prospectAudits).innerJoin(websiteAudits,eq(websiteAudits.id,prospectAudits.auditId)).where(and(eq(prospectAudits.prospectId,id),eq(prospectAudits.ownerUserId,user.id),eq(websiteAudits.ownerUserId,user.id))).orderBy(desc(websiteAudits.createdAt)),
 ]);
 return NextResponse.json({prospect:rows[0],activities,services,audits});
}
export async function PATCH(request:NextRequest,{params}:{params:Promise<{id:string}>}){
 const user=await ownerOnly();if(!user)return NextResponse.json({error:"Not found."},{status:404});
 if(!(await sameOrigin(request)))return NextResponse.json({error:"Cross-origin request blocked."},{status:403});
 const {id}=await params;const parsed=updateSchema.safeParse(await request.json().catch(()=>null));
 if(!parsed.success||Object.keys(parsed.data||{}).length===0)return NextResponse.json({error:"Invalid prospect update."},{status:400});
 const db=getDb();const existing=await db.select().from(websiteProspects).where(and(eq(websiteProspects.id,id),eq(websiteProspects.ownerUserId,user.id),isNull(websiteProspects.archivedAt))).limit(1);
 if(!existing.length)return NextResponse.json({error:"Prospect not found."},{status:404});
 const d=parsed.data;const set:Partial<typeof websiteProspects.$inferInsert>={updatedAt:new Date()};
 if(d.name!==undefined)set.name=d.name;
 if(d.websiteUrl!==undefined)set.websiteUrl=d.websiteUrl;
 if(d.email!==undefined)set.email=d.email;
 if(d.phone!==undefined)set.phone=d.phone;
 if(d.whatsapp!==undefined)set.whatsapp=d.whatsapp;
 if(d.industry!==undefined)set.industry=d.industry;
 if(d.location!==undefined)set.location=d.location;
 if(d.contactPerson!==undefined)set.contactPerson=d.contactPerson;
 if(d.leadSource!==undefined)set.leadSource=d.leadSource;
 if(d.notes!==undefined)set.notes=d.notes;
 if(d.estimatedValue!==undefined)set.estimatedValue=d.estimatedValue;
 if(d.nextFollowUpAt!==undefined)set.nextFollowUpAt=d.nextFollowUpAt?new Date(d.nextFollowUpAt):null;
 if(d.lastContactAt!==undefined)set.lastContactAt=d.lastContactAt?new Date(d.lastContactAt):null;
 if(d.websiteUrl!==undefined){
  set.normalizedDomain=normalizeProspectDomain(d.websiteUrl);
  if(d.websiteUrl&&!set.normalizedDomain)return NextResponse.json({error:"Enter a valid website URL."},{status:400});
  if(set.normalizedDomain){
   const duplicate=await db.select({id:websiteProspects.id}).from(websiteProspects)
    .where(and(eq(websiteProspects.ownerUserId,user.id),eq(websiteProspects.normalizedDomain,set.normalizedDomain),ne(websiteProspects.id,id),isNull(websiteProspects.archivedAt))).limit(1);
   if(duplicate.length)return NextResponse.json({error:"Another prospect already uses this website domain."},{status:409});
  }
 }
 if(d.stage!==undefined)set.stage=d.stage;
 const updated=await db.update(websiteProspects).set(set).where(and(eq(websiteProspects.id,id),eq(websiteProspects.ownerUserId,user.id))).returning();
 if(d.stage&&d.stage!==existing[0].stage){
  await db.insert(prospectActivities).values({prospectId:id,ownerUserId:user.id,actorUserId:user.id,activityType:"stage_changed",title:"Pipeline stage changed",body:existing[0].stage+" → "+d.stage,metadata:{from:existing[0].stage,to:d.stage}});
 }
 await db.insert(prospectActivities).values({prospectId:id,ownerUserId:user.id,actorUserId:user.id,activityType:"updated",title:"Prospect details updated",metadata:{fields:Object.keys(d)}});
 return NextResponse.json({prospect:updated[0]});
}
