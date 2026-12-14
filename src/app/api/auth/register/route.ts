import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/auth";
export const runtime = "nodejs";
export async function POST(request: NextRequest) {
  try {
    if(!process.env.AUTH_SECRET||process.env.AUTH_SECRET.length<32)return NextResponse.json({error:"إعدادات الجلسة غير مكتملة."},{status:503});
    const body=await request.json();
    const name=String(body.name??"").trim(), email=String(body.email??"").trim().toLowerCase(), phone=String(body.phone??"").trim(), password=String(body.password??"");
    if(body.acceptTerms!==true)return NextResponse.json({error:"يجب الموافقة على الشروط."},{status:400});
    if(name.length<2||name.length>100)return NextResponse.json({error:"يرجى إدخال الاسم بشكل صحيح."},{status:400});
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return NextResponse.json({error:"البريد الإلكتروني غير صحيح."},{status:400});
    if(password.length<10)return NextResponse.json({error:"كلمة المرور يجب ألا تقل عن 10 أحرف."},{status:400});
    if(!/^\+?[0-9\s-]{8,20}$/.test(phone))return NextResponse.json({error:"رقم الجوال غير صحيح."},{status:400});
    const exists=await prisma.user.findFirst({where:{OR:[{email},{phone}]}});
    if(exists)return NextResponse.json({error:"البريد أو رقم الجوال مسجل مسبقاً."},{status:409});
    const passwordHash=await bcrypt.hash(password,12);
    const user=await prisma.user.create({data:{name,email,phone,passwordHash,role:"CUSTOMER"},select:{id:true,name:true,email:true,role:true}});
    await createSession({...user,role:user.role});
    return NextResponse.json({user:{id:user.id,name:user.name,email:user.email,role:user.role}},{status:201});
  }catch{return NextResponse.json({error:"تعذر إنشاء الحساب حالياً."},{status:500});}
}
