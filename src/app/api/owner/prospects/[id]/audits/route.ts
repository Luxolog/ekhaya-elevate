import { NextRequest,NextResponse } from "next/server";
import { and,eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { prospectActivities,prospectAudits,websiteAudits,websiteProspects } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { sameOrigin } from "@/lib/security";
export const runtime="nodejs";
async function ownerOnly(){const u=await getCurrentUser();const e=process.env.OWNER_EMAIL?.trim().toLowerCase();return u&&u.owner&&e&&u.email.toLowerCase()===e?u:null;}
const schema=z.object({auditId:z.string().uuid()}).strict();
export async function POST(r:NextRequest,{params}:{params:Promise<{id:string}>}){
 const u=await ownerOnly();if(!u)return NextResponse.json({error:"Not found."},{status:404});
 if(!(await sameOrigin(r)))return NextResponse.json({error:"Cross-origin request blocked."},{status:403});
 const {id}=await params;const parsed=schema.safeParse(await r.json().catch(()=>null));if(!parsed.success)return NextResponse.json({error:"Select a valid saved audit."},{status:400});
 const db=getDb();const [p,a]=await Promise.all([
  db.select({id:websiteProspects.id}).from(websiteProspects).where(and(eq(websiteProspects.id,id),eq(websiteProspects.ownerUserId,u.id))).limit(1),
  db.select({id:websiteAudits.id}).from(websiteAudits).where(and(eq(websiteAudits.id,parsed.data.auditId),eq(websiteAudits.ownerUserId,u.id))).limit(1),
 ]);
 if(!p.length||!a.length)return NextResponse.json({error:"Prospect or audit not found."},{status:404});
 const linked=await db.insert(prospectAudits).values({prospectId:id,auditId:parsed.data.auditId,ownerUserId:u.id}).onConflictDoNothing().returning({id:prospectAudits.id});
 if(linked.length)await db.insert(prospectActivities).values({prospectId:id,ownerUserId:u.id,actorUserId:u.id,activityType:"audit_linked",title:"Website audit associated",metadata:{auditId:parsed.data.auditId}});
 return NextResponse.json({linked:linked.length>0},{status:linked.length?201:200});
}
