import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { SiteHeader } from "@/components/site-header";

const money=(v:unknown)=>new Intl.NumberFormat("ar-SA",{style:"currency",currency:"SAR",maximumFractionDigits:2}).format(Number(v));
export default async function DealPage({params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;
 const deal=await prisma.deal.findUnique({where:{slug},select:{title:true,description:true,imageUrl:true,dealPrice:true,originalPrice:true,targetQuantity:true,joinedQuantity:true,unit:true,endsAt:true,status:true}}).catch(()=>null);
 if(!deal)notFound();
 const pct=Math.min(100,Math.round(deal.joinedQuantity/deal.targetQuantity*100));
 const tax=Number(deal.dealPrice)*.15, total=Number(deal.dealPrice)+tax;
 const remaining=Math.max(0,deal.targetQuantity-deal.joinedQuantity);
 return <><SiteHeader/><main className="container" style={{padding:"28px 0 70px"}}>
 <div className="muted" style={{fontSize:13,marginBottom:20}}><Link href="/">الرئيسية</Link> / <Link href="/deals">الصفقات</Link> / {deal.title}</div>
 <div className="detail-grid"><section>
  <div className="detail-photo">{deal.imageUrl?<img src={deal.imageUrl} alt={deal.title}/>:<span>🛒</span>}</div>
  <div className="detail-card"><span className="pill">صفقة شراء مشترك</span><h1 style={{fontSize:30,margin:"12px 0"}}>{deal.title}</h1><p className="muted" style={{lineHeight:2}}>{deal.description}</p><h2>الوصف الكامل</h2><p style={{lineHeight:2}}>{deal.description}</p></div>
  <div className="detail-card"><h2>المواصفات</h2><table className="spec-table"><tbody><tr><td>حالة الصفقة</td><td>{deal.status==="ACTIVE"?"مفتوحة":"غير متاحة حالياً"}</td></tr><tr><td>الكمية المستهدفة</td><td>{deal.targetQuantity} {deal.unit}</td></tr><tr><td>الكمية المنضمة</td><td>{deal.joinedQuantity} {deal.unit}</td></tr><tr><td>المتبقي</td><td>{remaining} {deal.unit}</td></tr></tbody></table></div>
  <div className="detail-card"><h2>الشحن والاستلام</h2><p className="muted" style={{lineHeight:2}}>تبدأ ترتيبات تجهيز الطلب بعد اكتمال المجموعة وتأكيد الدفعات. تظهر تفاصيل مناطق الشحن ومدة التسليم النهائية في بيانات الصفقة المعتمدة.</p></div>
  <div className="detail-card"><h2>المشتركون في الصفقة</h2><p className="muted">{deal.joinedQuantity} مشاركاً انضموا حتى الآن · {remaining} {deal.unit} متبقية للوصول إلى الهدف.</p><div className="participant-grid">{Array.from({length:Math.min(deal.targetQuantity,12)},(_,i)=><div className={"participant"+(i>=deal.joinedQuantity?" empty":"")} key={i}><b>{i<deal.joinedQuantity?"✓":"+"}</b>{i<deal.joinedQuantity?"مشارك مؤكد":"مقعد متاح"}</div>)}</div></div>
 </section><aside>
  <div className="detail-card" style={{marginTop:0}}><span className="pill">مفتوحة · {pct>=80?"على وشك الاكتمال":"تستقبل مشاركين"}</span><h2 style={{marginTop:14}}>حالة الصفقة</h2><div style={{display:"flex",justifyContent:"space-between",alignItems:"end"}}><strong style={{fontSize:34,color:"var(--brand)"}}>{pct}%</strong><span className="muted">{deal.joinedQuantity} من {deal.targetQuantity}</span></div><div className="progress"><span style={{width:pct+"%"}}/></div><b>{remaining===0?"اكتملت الكمية المستهدفة":"باقي "+remaining+" "+deal.unit+" لاكتمال الصفقة"}</b><p className="muted">تنتهي الصفقة في {new Intl.DateTimeFormat("ar-SA",{dateStyle:"medium",timeStyle:"short"}).format(deal.endsAt)}</p></div>
  <div className="detail-card"><h2>ملخص السعر</h2><div className="price-summary"><div className="price-line"><span>سعر الصفقة</span><b>{money(deal.dealPrice)}</b></div><div className="price-line"><span>ضريبة القيمة المضافة (15%)</span><b>{money(tax)}</b></div><div className="price-line total"><span>الإجمالي للفرد</span><b>{money(total)}</b></div><div className="notice">لا يوجد مبلغ مطلوب الآن. يتم طلب سداد الإجمالي بعد اكتمال الكمية المستهدفة وإشعار المشاركين.</div><div className="price-line due"><span>المطلوب عند الانضمام</span><b>{money(0)}</b></div><div className="price-line"><span>المبلغ المستحق بعد الاكتمال</span><b>{money(total)}</b></div><Link href="/login" className="btn" style={{width:"100%",marginTop:10}}>انضم للصفقة</Link><p className="muted" style={{fontSize:12,textAlign:"center"}}>يتطلب الانضمام تسجيل الدخول. لا يتم تحصيل دفعة مقدمة وفق إعدادات المنصة الحالية.</p></div></div>
  <div className="detail-card"><h3>كيف تتم الصفقة؟</h3><div className="steps"><div className="step"><b>1 · انضم للصفقة</b><p className="muted">حدد الكمية المطلوبة دون دفع الآن.</p></div><div className="step"><b>2 · اكتمال المجموعة</b><p className="muted">نتحقق من وصول العدد إلى الهدف.</p></div><div className="step"><b>3 · أكمل الدفع</b><p className="muted">يصلك إشعار بالمبلغ النهائي ووسيلة السداد.</p></div><div className="step"><b>4 · تجهيز الطلب</b><p className="muted">يبدأ المورد تجهيز الطلب والشحن.</p></div></div></div>
 </aside></div></main></>
}
