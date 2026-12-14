import {NextRequest,NextResponse} from "next/server";
import {mkdir,writeFile,readFile,unlink} from "node:fs/promises";
import path from "node:path";
import {randomUUID} from "node:crypto";
import {prisma} from "@/lib/prisma";
import {getSession} from "@/lib/auth";
export const runtime="nodejs";
const root=path.join(process.cwd(),"private-uploads","deposits");
export async function POST(request:NextRequest,{params}:{params:Promise<{id:string}>}){
 const user=await getSession();if(!user)return NextResponse.json({error:"يلزم تسجيل الدخول."},{status:401});
 const {id}=await params;const p=await prisma.participation.findUnique({where:{id},select:{id:true,userId:true,depositStatus:true,status:true,deal:{select:{status:true,endsAt:true}}}});
 if(!p||p.userId!==user.id)return NextResponse.json({error:"طلب المشاركة غير موجود."},{status:404});
 if(p.status!=="PAYMENT_PENDING"||p.deal.status!=="ACTIVE"||p.deal.endsAt<=new Date())return NextResponse.json({error:"انتهت الصفقة أو لم يعد طلب المشاركة قابلاً للدفع."},{status:409});
 if(!["PENDING","REJECTED"].includes(p.depositStatus))return NextResponse.json({error:"لا يمكن رفع إيصال في هذه الحالة."},{status:409});
 const form=await request.formData();const file=form.get("receipt");
 if(!(file instanceof File))return NextResponse.json({error:"أرفق إيصال التحويل."},{status:400});
 if(file.size<1||file.size>5*1024*1024)return NextResponse.json({error:"حجم الملف يجب ألا يتجاوز 5 ميجابايت."},{status:400});
 const types:Record<string,string>={"image/jpeg":".jpg","image/png":".png","application/pdf":".pdf"};const ext=types[file.type];
 if(!ext)return NextResponse.json({error:"الصيغ المقبولة JPG أو PNG أو PDF."},{status:400});
 const bytes=Buffer.from(await file.arrayBuffer());
 const valid=ext===".jpg"?bytes.length>3&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255:ext===".png"?bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):bytes.subarray(0,5).toString("ascii")==="%PDF-";
 if(!valid)return NextResponse.json({error:"محتوى الملف لا يطابق صيغته."},{status:400});
 await mkdir(root,{recursive:true});const name=randomUUID()+ext;await writeFile(path.join(root,name),bytes,{flag:"wx"});
 try{
  await prisma.$transaction(async tx=>{
   if(p.depositStatus==="REJECTED"){
    const participation=await tx.participation.findUniqueOrThrow({where:{id},include:{deal:true}});
    if(participation.deal.status!=="ACTIVE"||participation.deal.endsAt<=new Date())throw new Error("DEAL_CLOSED");
    const reserved=await tx.deal.updateMany({where:{id:participation.dealId,status:"ACTIVE",endsAt:{gt:new Date()},joinedQuantity:{lte:participation.deal.targetQuantity-participation.quantity},reservedQuantity:{lte:participation.deal.targetQuantity-participation.quantity-participation.deal.joinedQuantity}},data:{reservedQuantity:{increment:participation.quantity}}});
    if(reserved.count!==1)throw new Error("NO_QUANTITY");
   }
   await tx.participation.update({where:{id},data:{depositReceiptUrl:name,depositStatus:"UNDER_REVIEW",depositReviewedAt:null,depositReviewerNote:null}});
  });
 }catch(error){await unlink(path.join(root,name)).catch(()=>{});const code=error instanceof Error?error.message:"";if(code==="DEAL_CLOSED"||code==="NO_QUANTITY")return NextResponse.json({error:"انتهت الصفقة أو لم تعد هناك كمية متاحة لإعادة تثبيت المشاركة."},{status:409});throw error;}
 return NextResponse.json({ok:true},{status:201});
}
export async function GET(_request:NextRequest,{params}:{params:Promise<{id:string}>}){
 const user=await getSession();if(!user)return NextResponse.json({error:"يلزم تسجيل الدخول."},{status:401});
 const {id}=await params;const p=await prisma.participation.findUnique({where:{id},select:{userId:true,depositReceiptUrl:true}});
 if(!p||!p.depositReceiptUrl||(p.userId!==user.id&&user.role!=="ADMIN"))return NextResponse.json({error:"الملف غير موجود."},{status:404});
 const ext=path.extname(p.depositReceiptUrl);if(![".jpg",".png",".pdf"].includes(ext))return NextResponse.json({error:"ملف غير صالح."},{status:404});
 try{const data=await readFile(path.join(root,path.basename(p.depositReceiptUrl)));return new NextResponse(data,{headers:{"Content-Type":ext===".pdf"?"application/pdf":ext===".png"?"image/png":"image/jpeg","Content-Disposition":"inline","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});}catch{return NextResponse.json({error:"تعذر قراءة الإيصال."},{status:404});}
}
