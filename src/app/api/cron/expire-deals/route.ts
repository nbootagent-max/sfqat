import {NextRequest,NextResponse} from "next/server";
import {prisma} from "@/lib/prisma";
export async function GET(request:NextRequest){
 const secret=process.env.CRON_SECRET;if(!secret||request.headers.get("authorization")!=="Bearer "+secret)return NextResponse.json({error:"غير مصرح."},{status:401});
 const now=new Date();const expired=await prisma.deal.findMany({where:{status:{in:["ACTIVE","UPCOMING"]},endsAt:{lte:now}},select:{id:true,title:true,participations:{where:{status:{in:["JOINED","PAYMENT_PENDING"]}},select:{id:true,userId:true,depositStatus:true,depositReceiptUrl:true}}}});
 let cancelled=0;
 for(const d of expired){await prisma.$transaction(async tx=>{
  const changed=await tx.deal.updateMany({where:{id:d.id,status:{in:["ACTIVE","UPCOMING"]},endsAt:{lte:now}},data:{status:"CANCELLED",reservedQuantity:0}});
  if(changed.count){
   cancelled++;
   for(const p of d.participations){
    const needsRefund=(p.depositStatus==="APPROVED"||p.depositStatus==="UNDER_REVIEW")&&Boolean(p.depositReceiptUrl);
    const nextDepositStatus=needsRefund?"REFUND_PENDING":p.depositStatus;
    await tx.participation.update({where:{id:p.id},data:{status:"CANCELLED",depositStatus:nextDepositStatus}});
    await tx.notification.create({data:{userId:p.userId,type:"DEAL_CANCELLED",title:"تم إلغاء الصفقة",message:needsRefund?"لم تكتمل الكمية المستهدفة لصفقة "+d.title+". عربونك مستحق الاسترداد، وسيتم إشعارك عند إتمام إعادته.":"لم تكتمل الكمية المستهدفة لصفقة "+d.title+". لم يتم اعتماد أو تحصيل عربون منك."}});
   }
  }
 });}
 return NextResponse.json({expired:cancelled});
}
