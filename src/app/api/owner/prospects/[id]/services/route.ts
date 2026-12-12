import { NextRequest,NextResponse } from "next/server";
import { and,desc,eq,isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { prospectActivities,prospectServices,websiteProspects } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { sameOrigin } from "@/lib/security";
export const runtime="nodejs";
async function ownerOnly(){const u=await getCurrentUser();const e=process.env.OWNER_EMAIL?.trim().toLowerCase();return u&&u.owner&&e&&u.email.toLowerCase()===e?u:null;}
const schema=z.object({serviceName:z.string().trim().min(1).max(160),description:z.string().max(5000).nullable().optional(),proposedPrice:z.string().regex(/^\d{1,10}(\.\d{1,2})?$/).nullable().optional()}).strict();
export async function POST(r:NextRequest,{params}:{params:Promise<{id:string}>}){const u=await ownerOnly();if(!u)return NextResponse.json({error:"Not found."},{status:404});if(!(await sameOrigin(r)))return NextResponse.json({error:"Cross-origin request blocked."},{status:403});const {id}=await params;const parsed=schema.safeParse(await r.json().catch(()=>null));if(!parsed.success)return NextResponse.json({error:"Invalid proposed service."},{status:400});const db=getDb();const p=await db.select({id:websiteProspects.id}).from(websiteProspects).where(and(eq(websiteProspects.id,id),eq(websiteProspects.ownerUserId,u.id),isNull(websiteProspects.archivedAt))).limit(1);if(!p.length)return NextResponse.json({error:"Prospect not found."},{status:404});const d=parsed.data;const rows=await db.insert(prospectServices).values({prospectId:id,ownerUserId:u.id,serviceName:d.serviceName,description:d.description||null,proposedPrice:d.proposedPrice||null}).returning();await db.insert(prospectActivities).values({prospectId:id,ownerUserId:u.id,actorUserId:u.id,activityType:"service_proposed",title:"Service proposed: "+d.serviceName,body:d.description||null,metadata:{price:d.proposedPrice||null,currency:"ZAR"}});return NextResponse.json({service:rows[0]},{status:201});}
