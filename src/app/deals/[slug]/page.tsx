import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";

const money = (value: unknown) => new Intl.NumberFormat("ar-SA", { style: "currency", currency: "SAR" }).format(Number(value));

export default async function DealPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const deal = await prisma.deal.findUnique({
    where: { slug },
    select: { title:true, description:true, imageUrl:true, dealPrice:true, originalPrice:true, targetQuantity:true, joinedQuantity:true, unit:true, endsAt:true, status:true }
  });
  if (!deal) notFound();
  const progress = Math.min(100, Math.round(deal.joinedQuantity / deal.targetQuantity * 100));
  return <main className="container" style={{padding:"32px 0 70px"}}>
    <Link href="/" className="eyebrow">← العودة إلى الصفقات</Link>
    <article className="hero-panel" style={{marginTop:20}}>
      <span className="eyebrow">تفاصيل الصفقة</span><h1>{deal.title}</h1>
      {deal.imageUrl ? <img src={deal.imageUrl} alt={deal.title} style={{width:"100%",maxHeight:340,objectFit:"cover",borderRadius:16}}/> : <div className="deal-art" style={{borderRadius:16}}>🛒</div>}
      <p>{deal.description}</p>
      <p><strong className="price">{money(deal.dealPrice)}</strong> <span className="old-price">{money(deal.originalPrice)}</span> / {deal.unit}</p>
      <div className="progress"><span style={{width:progress+"%"}}/></div>
      <div className="deal-meta"><span>{progress}% من الهدف</span><span>{deal.joinedQuantity} من {deal.targetQuantity} {deal.unit}</span></div>
      <p className="muted">ينتهي في: {new Intl.DateTimeFormat("ar-SA",{dateStyle:"full",timeStyle:"short"}).format(deal.endsAt)}</p>
      <div className="empty"><h3>الانضمام الإلكتروني قيد التجهيز</h3><p className="muted">هذه صفحة تفاصيل مرتبطة ببيانات الصفقة. سنفعّل التسجيل والانضمام بعد إضافة نظام الحسابات والتحقق من الكميات.</p></div>
      <p className="muted">سيتم طلب الدفع بعد وصول الصفقة إلى الكمية المستهدفة. وإذا انتهت المدة دون اكتمالها، تُلغى الصفقة.</p>
    </article>
  </main>;
}
