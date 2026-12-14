import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/auth";
export async function POST(request:NextRequest){
 try{
  const body=await request.json();const identifier=String(body.identifier??"").trim().toLowerCase();const password=String(body.password??"");
  if(!identifier||!password)return NextResponse.json({error:"أدخل بيانات الدخول."},{status:400});
  const user=await prisma.user.findFirst({where:{OR:[{email:identifier},{phone:identifier}]}});
  if(!user||!user.isActive||!(await bcrypt.compare(password,user.passwordHash)))return NextResponse.json({error:"بيانات الدخول غير صحيحة."},{status:401});
  await createSession({id:user.id,name:user.name,email:user.email,role:user.role});
  return NextResponse.json({user:{id:user.id,name:user.name,email:user.email,role:user.role}});
 }catch{return NextResponse.json({error:"تعذر تسجيل الدخول."},{status:500});}
}
