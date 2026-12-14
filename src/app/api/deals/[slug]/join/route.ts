import {NextRequest,NextResponse} from "next/server";
import {Prisma} from "@prisma/client";
import {prisma} from "@/lib/prisma";
import {getSession} from "@/lib/auth";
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
   const remaining=deal.targetQuantity-deal.joinedQuantity-deal.reservedQuantity;
   if(quantity>remaining)throw new Error("INSUFFICIENT_QUANTITY");
   const existing=await tx.participation.findUnique({where:{dealId_userId:{dealId:deal.id,userId:user.id}}});
   if(existing)throw new Error("ALREADY_JOINED");
   const reserved=await tx.deal.updateMany({where:{id:deal.id,status:"ACTIVE",endsAt:{gt:new Date()},joinedQuantity:{lte:deal.targetQuantity-quantity},reservedQuantity:{lte:deal.targetQuantity-quantity-deal.joinedQuantity}},data:{reservedQuantity:{increment:quantity}}});
   if(reserved.count!==1)throw new Error("INSUFFICIENT_QUANTITY");
   const total=Number((Number(deal.dealPrice)*quantity).toFixed(2));
   const deposit=Number((total*Number(deal.depositRate)).toFixed(2));
   const participation=await tx.participation.create({data:{dealId:deal.id,userId:user.id,quantity,unitPrice:deal.dealPrice,totalAmount:total,depositAmount:deposit,depositStatus:"PENDING",status:"PAYMENT_PENDING"}});
   await tx.notification.create({data:{userId:user.id,type:"DEAL_UPDATE",title:"تم إنشاء طلب المشاركة",message:"أكمل دفع العربون ورفع الإيصال لتثبيت الكمية في صفقة "+deal.title+". العربون يُخصم بالكامل من قيمة مشترياتك عند اكتمال الصفقة."}});
   return {participationId:participation.id,quantity,depositAmount:deposit,depositRate:Number(deal.depositRate),unitPrice:Number(deal.dealPrice),message:"ارفع إيصال العربون لتثبيت مشاركتك."};
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
  return NextResponse.json({ok:true,...result},{status:201});
 }catch(error){
  const code=error instanceof Error?error.message:"";
  const messages:Record<string,string>={DEAL_CLOSED:"الصفقة غير متاحة للانضمام حالياً.",MINIMUM_ORDER:"الكمية أقل من الحد الأدنى للطلب.",ALREADY_JOINED:"لديك طلب مشاركة سابق في هذه الصفقة.",INSUFFICIENT_QUANTITY:"الكمية المتبقية لا تكفي لهذا الطلب."};
  if(code in messages)return NextResponse.json({error:messages[code]},{status:409});
  if(error instanceof Prisma.PrismaClientKnownRequestError&&error.code==="P2034")return NextResponse.json({error:"حدث تحديث متزامن للصفقة. أعد المحاولة."},{status:409});
  return NextResponse.json({error:"تعذر تسجيل المشاركة."},{status:500});
 }
}
