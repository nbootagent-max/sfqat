import {NextResponse} from "next/server";
import {prisma} from "@/lib/prisma";
import {requireRole} from "@/lib/auth";
export async function GET(){const auth=await requireRole(["ADMIN"]);if(auth.response)return auth.response;const items=await prisma.participation.findMany({where:{depositStatus:{in:["UNDER_REVIEW","REFUND_PENDING"]}},include:{user:{select:{name:true,email:true,phone:true}},deal:{select:{title:true,slug:true}},},orderBy:{updatedAt:"asc"}});return NextResponse.json({items});}
