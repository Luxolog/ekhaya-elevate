import { NextRequest,NextResponse } from "next/server";
import { and,desc,eq,isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { prospectActivities,websiteProspects } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { allowAttempt,sameOrigin } from "@/lib/security";
export const runtime="nodejs";
async function ownerOnly(){const u=await getCurrentUser();const e=process.env.OWNER_EMAIL?.trim().toLowerCase();return u&&u.owner&&e&&u.email.toLowerCase()===e?u:null;}
const schema=z.object({activityType:z.enum(["note","call","meeting","email","proposal","follow_up"]),title:z.string().trim().min(1).max(180),body:z.string().max(10000).nullable().optional(),dueAt:z.string().datetime().nullable().optional()}).strict();
export async function GET(_r:NextRequest,{params}:{params:Promise<{id:string}>}){const u=await ownerOnly();if(!u)return NextResponse.json({error:"Not found."},{status:404});const {id}=await params;const db=getDb();const p=await db.select({id:websiteProspects.id}).from(websiteProspects).where(and(eq(websiteProspects.id,id),eq(websiteProspects.ownerUserId,u.id),isNull(websiteProspects.archivedAt))).limit(1);if(!p.length)return NextResponse.json({error:"Not found."},{status:404});const items=await db.select().from(prospectActivities).where(and(eq(prospectActivities.prospectId,id),eq(prospectActivities.ownerUserId,u.id))).orderBy(desc(prospectActivities.createdAt));return NextResponse.json({activities:items});}
export async function POST(r:NextRequest,{params}:{params:Promise<{id:string}>}){const u=await ownerOnly();if(!u)return NextResponse.json({error:"Not found."},{status:404});if(!(await sameOrigin(r)))return NextResponse.json({error:"Cross-origin request blocked."},{status:403});if(!(await allowAttempt("prospect-activity:"+u.id,60)))return NextResponse.json({error:"Too many requests."},{status:429});const {id}=await params;const parsed=schema.safeParse(await r.json().catch(()=>null));if(!parsed.success)return NextResponse.json({error:"Invalid activity details."},{status:400});const db=getDb();const p=await db.select({id:websiteProspects.id}).from(websiteProspects).where(and(eq(websiteProspects.id,id),eq(websiteProspects.ownerUserId,u.id),isNull(websiteProspects.archivedAt))).limit(1);if(!p.length)return NextResponse.json({error:"Prospect not found."},{status:404});const d=parsed.data;const rows=await db.insert(prospectActivities).values({prospectId:id,ownerUserId:u.id,actorUserId:u.id,activityType:d.activityType,title:d.title,body:d.body||null,dueAt:d.dueAt?new Date(d.dueAt):null}).returning();await db.update(websiteProspects).set({updatedAt:new Date(),...(d.activityType==="call"||d.activityType==="meeting"||d.activityType==="email"?{lastContactAt:new Date()}:{}),...(d.activityType==="follow_up"&&d.dueAt?{nextFollowUpAt:new Date(d.dueAt)}:{})}).where(eq(websiteProspects.id,id));return NextResponse.json({activity:rows[0]},{status:201});}

const completionSchema=z.object({activityId:z.string().uuid(),completed:z.boolean()}).strict();
export async function PATCH(r:NextRequest,{params}:{params:Promise<{id:string}>}){
 const u=await ownerOnly();if(!u)return NextResponse.json({error:"Not found."},{status:404});
 if(!(await sameOrigin(r)))return NextResponse.json({error:"Cross-origin request blocked."},{status:403});
 const {id}=await params;const parsed=completionSchema.safeParse(await r.json().catch(()=>null));
 if(!parsed.success)return NextResponse.json({error:"Invalid follow-up update."},{status:400});
 const db=getDb();
 const rows=await db.update(prospectActivities).set({completedAt:parsed.data.completed?new Date():null})
  .where(and(eq(prospectActivities.id,parsed.data.activityId),eq(prospectActivities.prospectId,id),eq(prospectActivities.ownerUserId,u.id),eq(prospectActivities.activityType,"follow_up"))).returning();
 if(!rows.length)return NextResponse.json({error:"Follow-up not found."},{status:404});
 await db.insert(prospectActivities).values({prospectId:id,ownerUserId:u.id,actorUserId:u.id,activityType:"follow_up_status",title:parsed.data.completed?"Follow-up completed":"Follow-up reopened",metadata:{activityId:parsed.data.activityId}});
 return NextResponse.json({activity:rows[0]});
}
