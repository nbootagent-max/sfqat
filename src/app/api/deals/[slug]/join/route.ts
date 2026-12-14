import {NextRequest,NextResponse} from "next/server";
import {Prisma} from "@prisma/client";
import {prisma} from "@/lib/prisma";import {getSession} from "@/lib/auth";
export const runtime="nodejs";
export async function POST(request:NextRequest,{params}:{params:Promise<{slug:string}>}){
 const user=await getSession();if(!user)return NextResponse.json({error:"سجّل الدخول أولاً للانضمام."},{status:401});
 const {slug}=await params;const body=await request.json().catch(()=>({}));const quantity=Number(body.quantity);
 if(!Number.isSafeInteger(quantity)||quantity<1||quantity>100000)return NextResponse.json({error:"الكمية غير صحيحة."},{status:400});
 try{
  const result=await prisma.$transaction(async tx=>{
   const deal=await tx.deal.findUnique({where:{slug}});
   if(!deal||deal.status!=="ACTIVE"||deal.startsAt>new Date()||deal.endsAt<=new Date())throw new Error("DEAL_CLOSED");
   if(quantity<deal.minimumOrder)throw new Error("MINIMUM_ORDER");
   const existing=await tx.participation.findUnique({where:{dealId_userId:{dealId:deal.id,userId:user.id}}});
   if(existing)throw new Error("ALREADY_JOINED");
   const updated=await tx.deal.updateMany({where:{id:deal.id,status:"ACTIVE",endsAt:{gt:new Date()},joinedQuantity:{lte:deal.targetQuantity-quantity}},data:{joinedQuantity:{increment:quantity}}});
   if(updated.count!==1)throw new Error("INSUFFICIENT_QUANTITY");
   const total=Number(deal.dealPrice)*quantity;
   const participation=await tx.participation.create({data:{dealId:deal.id,userId:user.id,quantity,unitPrice:deal.dealPrice,totalAmount:total}});
   const current=await tx.deal.findUniqueOrThrow({where:{id:deal.id},select:{joinedQuantity:true,targetQuantity:true,title:true}});
   let completed=false;
   if(current.joinedQuantity>=current.targetQuantity){
    completed=true;
    await tx.deal.update({where:{id:deal.id},data:{status:"PAYMENT_OPEN"}});
    const participants=await tx.participation.findMany({where:{dealId:deal.id,status:"JOINED"},select:{id:true,userId:true,totalAmount:true}});
    const vat=await tx.platformSetting.findUnique({where:{key:"VAT_RATE"}});
    const rate=Math.max(0,Math.min(1,Number(vat?.value??"0")));
    for(const p of participants){
     const base=Number(p.totalAmount),tax=Number((base*rate).toFixed(2));
     await tx.payment.upsert({where:{participationId:p.id},create:{participationId:p.id,dealId:deal.id,userId:p.userId,amount:Number((base+tax).toFixed(2)),taxAmount:tax},update:{}});
     await tx.participation.update({where:{id:p.id},data:{status:"PAYMENT_PENDING"}});
     await tx.notification.create({data:{userId:p.userId,type:"PAYMENT_REQUEST",title:"اكتملت الصفقة — حان وقت الدفع",message:"اكتملت كمية صفقة "+current.title+". يمكنك الآن سداد المبلغ وإرفاق إيصال التحويل."}});
    }
   }else{
    await tx.notification.create({data:{userId:user.id,type:"DEAL_UPDATE",title:"تم تسجيل مشاركتك",message:"تم تسجيل الكمية المطلوبة في صفقة "+current.title+". لن يتم طلب الدفع إلا بعد اكتمال الكمية."}});
   }
   return {participationId:participation.id,joinedQuantity:current.joinedQuantity,targetQuantity:current.targetQuantity,completed};
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
  return NextResponse.json({ok:true,...result},{status:201});
 }catch(error){
  const code=error instanceof Error?error.message:"";
  const messages:Record<string,string>={DEAL_CLOSED:"الصفقة غير متاحة للانضمام حالياً.",MINIMUM_ORDER:"الكمية أقل من الحد الأدنى للطلب.",ALREADY_JOINED:"لديك مشاركة سابقة في هذه الصفقة.",INSUFFICIENT_QUANTITY:"الكمية المتبقية لا تكفي لهذا الطلب."};
  if(code in messages)return NextResponse.json({error:messages[code]},{status:409});
  if(error instanceof Prisma.PrismaClientKnownRequestError&&error.code==="P2034")return NextResponse.json({error:"حدث تحديث متزامن للصفقة. أعد المحاولة."},{status:409});
  return NextResponse.json({error:"تعذر تسجيل المشاركة."},{status:500});
 }
}
