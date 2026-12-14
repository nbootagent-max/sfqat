import {NextRequest,NextResponse} from "next/server";
import {Prisma} from "@prisma/client";
import {prisma} from "@/lib/prisma";
import {requireRole} from "@/lib/auth";
export async function PATCH(request:NextRequest,{params}:{params:Promise<{id:string}>}){
 const auth=await requireRole(["ADMIN"]);if(auth.response)return auth.response;
 const {id}=await params;const body=await request.json().catch(()=>({}));const status=body.status;
 if(!["APPROVED","REJECTED","REFUNDED"].includes(status))return NextResponse.json({error:"قرار المراجعة غير صحيح."},{status:400});
 const note=String(body.note??"").slice(0,500);
 try{
  const result=await prisma.$transaction(async tx=>{
   const p=await tx.participation.findUnique({where:{id},include:{deal:true}});
   if(!p)throw new Error("NOT_FOUND");
   if(status==="REFUNDED"){
    if(p.depositStatus!=="REFUND_PENDING")throw new Error("REFUND_NOT_PENDING");
    const updated=await tx.participation.update({where:{id},data:{depositStatus:"REFUNDED",depositReviewedAt:new Date(),depositReviewerNote:note}});
    await tx.notification.create({data:{userId:p.userId,type:"DEAL_CANCELLED",title:"تم رد العربون",message:"تم تسجيل إعادة عربونك لصفقة "+p.deal.title+"."}});
    return updated;
   }
   if(p.depositStatus!=="UNDER_REVIEW")throw new Error("NOT_REVIEWABLE");
   if(status==="REJECTED"){
    const updated=await tx.participation.update({where:{id},data:{depositStatus:"REJECTED",depositReviewedAt:new Date(),depositReviewerNote:note}});
    await tx.deal.updateMany({where:{id:p.dealId,reservedQuantity:{gte:p.quantity}},data:{reservedQuantity:{decrement:p.quantity}}});
    await tx.notification.create({data:{userId:p.userId,type:"DEAL_UPDATE",title:"إيصال العربون يحتاج إلى مراجعة",message:"تعذر اعتماد إيصال العربون لصفقة "+p.deal.title+". "+(note||"يرجى رفع إيصال صحيح.")}});
    return updated;
   }
   if(p.deal.status!=="ACTIVE"||p.deal.endsAt<=new Date())throw new Error("DEAL_CLOSED");
   const changed=await tx.participation.updateMany({where:{id,depositStatus:"UNDER_REVIEW",status:"PAYMENT_PENDING"},data:{depositStatus:"APPROVED",depositReviewedAt:new Date(),depositReviewerNote:note,status:"JOINED"}});
   if(changed.count!==1)throw new Error("NOT_REVIEWABLE");
   const moved=await tx.deal.updateMany({where:{id:p.dealId,status:"ACTIVE",endsAt:{gt:new Date()},reservedQuantity:{gte:p.quantity},joinedQuantity:{lte:p.deal.targetQuantity-p.quantity}},data:{reservedQuantity:{decrement:p.quantity},joinedQuantity:{increment:p.quantity}}});
   if(moved.count!==1)throw new Error("INSUFFICIENT_QUANTITY");
   const updatedDeal=await tx.deal.findUniqueOrThrow({where:{id:p.dealId}});
   await tx.notification.create({data:{userId:p.userId,type:"DEAL_UPDATE",title:"تم تثبيت مشاركتك",message:"تم اعتماد العربون وتثبيت كميتك في صفقة "+p.deal.title+". العربون محسوب من قيمة مشترياتك."}});
   if(updatedDeal.joinedQuantity>=updatedDeal.targetQuantity){
    await tx.deal.update({where:{id:p.dealId},data:{status:"PAYMENT_OPEN"}});
    const participants=await tx.participation.findMany({where:{dealId:p.dealId,status:"JOINED"},select:{id:true,userId:true,totalAmount:true,depositAmount:true}});
    const setting=await tx.platformSetting.findUnique({where:{key:"VAT_RATE"}});
    const rate=Math.max(0,Math.min(1,Number(setting?.value??"0")));
    for(const item of participants){
     const base=Number(item.totalAmount),tax=Number((base*rate).toFixed(2));
     const balance=Number(Math.max(0,base+tax-Number(item.depositAmount)).toFixed(2));
     await tx.payment.upsert({where:{participationId:item.id},create:{participationId:item.id,dealId:p.dealId,userId:item.userId,amount:balance,taxAmount:tax},update:{amount:balance,taxAmount:tax,status:"PENDING"}});
     await tx.participation.update({where:{id:item.id},data:{status:"PAYMENT_PENDING"}});
     await tx.notification.create({data:{userId:item.userId,type:"PAYMENT_REQUEST",title:"اكتملت الصفقة — المبلغ المتبقي",message:"اكتملت صفقة "+p.deal.title+". تم خصم العربون من إجمالي طلبك، والمبلغ الظاهر في صفحة الدفعات هو المتبقي بعد الخصم."}});
    }
   }
   return await tx.participation.findUniqueOrThrow({where:{id}});
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
  return NextResponse.json({ok:true,participation:result});
 }catch(error){
  const code=error instanceof Error?error.message:"";
  const messages:Record<string,string>={NOT_FOUND:"المشاركة غير موجودة.",REFUND_NOT_PENDING:"لا يوجد عربون بانتظار الاسترداد.",NOT_REVIEWABLE:"الإيصال غير متاح للمراجعة.",DEAL_CLOSED:"انتهت الصفقة أو لم تعد نشطة.",INSUFFICIENT_QUANTITY:"لم تعد هناك كمية كافية لتثبيت المشاركة."};
  if(code in messages)return NextResponse.json({error:messages[code]},{status:409});
  if(error instanceof Prisma.PrismaClientKnownRequestError&&error.code==="P2034")return NextResponse.json({error:"حدث تحديث متزامن. أعد المحاولة."},{status:409});
  return NextResponse.json({error:"تعذرت معالجة العربون."},{status:500});
 }
}
